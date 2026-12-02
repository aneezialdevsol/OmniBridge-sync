import dotenv from 'dotenv';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import {
  analyzeTranscriptForRequirements,
  generateMeetingSummaryReport,
  refineRequirementWithAnswer,
  transcribeAudioChunk,
} from './server/ai.js';
import {
  createSessionToken,
  store,
  verifyPassword,
  verifySessionToken,
} from './server/store.js';

dotenv.config();

const PORT = 3000;
const COOKIE_NAME = 'omnibridge_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

function getRequestToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[COOKIE_NAME] || null;
}

function setSessionCookie(res: express.Response, token: string, rememberMe: boolean): void {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  if (rememberMe) {
    parts.push(`Max-Age=${60 * 60 * 24 * 14}`);
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(res: express.Response): void {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=None; Partitioned; Max-Age=0`,
  );
}

function verifyMutationOrigin(req: express.Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (!origin || !host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

interface AuthedRequest extends express.Request {
  currentUser?: ReturnType<typeof store.findUserById>;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '32mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  // Active WebSocket connections keyed by userId
  const userSockets = new Map<string, Set<WebSocket>>();
  // Meeting room memberships: meetingId -> Set<{ userId, ws }>
  const meetingRooms = new Map<string, Map<string, WebSocket>>();

  const sendToUser = (userId: string, payload: unknown): void => {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    const raw = JSON.stringify(payload);
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  };

  const broadcastToMeeting = (meetingId: string, payload: unknown, excludeUserId?: string): void => {
    const room = meetingRooms.get(meetingId);
    if (!room) return;
    const raw = JSON.stringify(payload);
    for (const [uid, ws] of room.entries()) {
      if (excludeUserId && uid === excludeUserId) continue;
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(raw);
      }
    }
  };

  const broadcastToMeetingParticipants = (
    meeting: { id: string; hostId: string; participantIds: string[] },
    payload: unknown,
  ): void => {
    const targets = new Set([meeting.hostId, ...meeting.participantIds]);
    for (const uid of targets) {
      sendToUser(uid, payload);
    }
  };

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    if (url.pathname !== '/ws') {
      return;
    }
    const cookies = parseCookies(req.headers.cookie);
    const cookieUserId = verifySessionToken(cookies[COOKIE_NAME]);
    const tokenParam = url.searchParams.get('token');
    const queryUserId = verifySessionToken(tokenParam);
    const userId = cookieUserId || queryUserId;

    if (!userId || !store.findUserById(userId)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, userId);
    });
  });

  wss.on('connection', (ws: WebSocket, userId: string) => {
    let sockets = userSockets.get(userId);
    if (!sockets) {
      sockets = new Set();
      userSockets.set(userId, sockets);
    }
    sockets.add(ws);
    store.updateLastSeen(userId);

    const joinedMeetings = new Set<string>();

    ws.on('message', (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type?: string;
          meetingId?: string;
          targetUserId?: string;
          sdp?: unknown;
          candidate?: unknown;
          audioEnabled?: boolean;
          videoEnabled?: boolean;
          isRecording?: boolean;
        };

        const currentUser = store.findUserById(userId);
        if (!currentUser || !msg.type || !msg.meetingId) return;

        const meeting = store.getMeetingIfAuthorized(msg.meetingId, currentUser);
        if (!meeting) return;

        if (msg.type === 'room:join') {
          let room = meetingRooms.get(meeting.id);
          if (!room) {
            room = new Map();
            meetingRooms.set(meeting.id, room);
          }
          room.set(userId, ws);
          joinedMeetings.add(meeting.id);

          const activePeers = Array.from(room.keys())
            .filter((uid) => uid !== userId)
            .map((uid) => {
              const u = store.findUserById(uid);
              return u ? store.toPublicUser(u) : null;
            })
            .filter(Boolean);

          ws.send(
            JSON.stringify({
              type: 'room:peers',
              meetingId: meeting.id,
              peers: activePeers,
            }),
          );

          broadcastToMeeting(
            meeting.id,
            {
              type: 'room:user-joined',
              meetingId: meeting.id,
              user: store.toPublicUser(currentUser),
            },
            userId,
          );
        } else if (msg.type === 'room:leave') {
          const room = meetingRooms.get(meeting.id);
          if (room) {
            room.delete(userId);
            if (room.size === 0) meetingRooms.delete(meeting.id);
          }
          joinedMeetings.delete(meeting.id);
          broadcastToMeeting(
            meeting.id,
            {
              type: 'room:user-left',
              meetingId: meeting.id,
              userId,
            },
            userId,
          );
        } else if (
          (msg.type === 'webrtc:offer' ||
            msg.type === 'webrtc:answer' ||
            msg.type === 'webrtc:ice-candidate') &&
          msg.targetUserId
        ) {
          const room = meetingRooms.get(meeting.id);
          const targetWs = room?.get(msg.targetUserId);
          if (targetWs && targetWs.readyState === WebSocket.OPEN) {
            targetWs.send(
              JSON.stringify({
                type: msg.type,
                meetingId: meeting.id,
                fromUserId: userId,
                fromUser: store.toPublicUser(currentUser),
                sdp: msg.sdp,
                candidate: msg.candidate,
              }),
            );
          }
        } else if (msg.type === 'meeting:media-state') {
          broadcastToMeeting(
            meeting.id,
            {
              type: 'meeting:media-state',
              meetingId: meeting.id,
              userId,
              audioEnabled: Boolean(msg.audioEnabled),
              videoEnabled: Boolean(msg.videoEnabled),
            },
            userId,
          );
        } else if (msg.type === 'meeting:recording-state') {
          broadcastToMeeting(meeting.id, {
            type: 'meeting:recording-state',
            meetingId: meeting.id,
            userId,
            userName: currentUser.fullName,
            isRecording: Boolean(msg.isRecording),
          });
        }
      } catch {
        // Ignore malformed WebSocket frames
      }
    });

    ws.on('close', () => {
      const set = userSockets.get(userId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          userSockets.delete(userId);
          store.updateLastSeen(userId);
        }
      }
      for (const meetingId of joinedMeetings) {
        const room = meetingRooms.get(meetingId);
        if (room && room.get(userId) === ws) {
          room.delete(userId);
          if (room.size === 0) meetingRooms.delete(meetingId);
          broadcastToMeeting(meetingId, {
            type: 'room:user-left',
            meetingId,
            userId,
          });
        }
      }
    });
  });

  // CSRF check on mutating API routes
  app.use('/api', (req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
      if (!verifyMutationOrigin(req)) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    }
    next();
  });

  const requireAuth: express.RequestHandler = (req: AuthedRequest, res, next) => {
    const token = getRequestToken(req);
    const userId = verifySessionToken(token);
    if (!userId) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const user = store.findUserById(userId);
    if (!user) {
      res.status(401).json({ error: 'Session user no longer exists.' });
      return;
    }
    req.currentUser = user;
    next();
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'OmniBridge Sync Live Meeting & Requirement Intelligence API',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    });
  });

  // Auth routes
  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: store.toPublicUser(req.currentUser!) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password, rememberMe } = req.body as {
      email?: string;
      password?: string;
      rememberMe?: boolean;
    };
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const user = store.findUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.isDemo && !user.passwordHash) {
      res.status(401).json({
        error: 'This is a Demo Workspace account. Use the Demo Workspace buttons below or sign up with your own credentials.',
      });
      return;
    }
    if (!verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const token = createSessionToken(user.id);
    setSessionCookie(res, token, Boolean(rememberMe));
    store.updateLastSeen(user.id);
    res.json({ user: store.toPublicUser(user), token });
  });

  app.post('/api/auth/demo-login', (req, res) => {
    const { accountKey, rememberMe } = req.body as {
      accountKey?: string;
      rememberMe?: boolean;
    };
    if (accountKey !== 'client' && accountKey !== 'developer' && accountKey !== 'architect') {
      res.status(400).json({ error: 'Invalid demo workspace selection.' });
      return;
    }
    const user = store.getDemoAccount(accountKey);
    if (!user) {
      res.status(404).json({ error: 'Demo account unavailable.' });
      return;
    }
    const token = createSessionToken(user.id);
    setSessionCookie(res, token, rememberMe !== false);
    store.updateLastSeen(user.id);
    res.json({ user: store.toPublicUser(user), token });
  });

  app.post('/api/auth/signup', (req, res) => {
    const { fullName, email, password, role, acceptedTerms } = req.body as {
      fullName?: string;
      email?: string;
      password?: string;
      role?: string;
      acceptedTerms?: boolean;
    };
    if (typeof fullName !== 'string' || fullName.trim().length < 2) {
      res.status(400).json({ error: 'Full name must be at least 2 characters.' });
      return;
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (
      typeof password !== 'string' ||
      password.length < 8 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password)
    ) {
      res.status(400).json({
        error: 'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      });
      return;
    }
    if (role !== 'Client' && role !== 'Developer') {
      res.status(400).json({ error: 'Please select Client or Developer as your role.' });
      return;
    }
    if (!acceptedTerms) {
      res.status(400).json({ error: 'Please accept the Terms and Conditions.' });
      return;
    }
    if (store.findUserByEmail(email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user = store.createUser({ fullName, email, password, role });
    const token = createSessionToken(user.id);
    setSessionCookie(res, token, true);
    res.status(201).json({ user: store.toPublicUser(user), token });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body as { email?: string };
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    res.json({
      message:
        'If an account exists for that email, recovery instructions have been prepared by your workspace administrator.',
    });
  });

  app.post('/api/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Profile
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const updated = store.updateUserProfile(req.currentUser!.id, req.body || {});
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: store.toPublicUser(updated) });
  });

  app.post('/api/profile/change-password', requireAuth, (req: AuthedRequest, res) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };
    const user = req.currentUser!;
    if (user.isDemo) {
      res.status(400).json({ error: 'Password changes are disabled for Demo Workspace accounts.' });
      return;
    }
    if (typeof currentPassword !== 'string' || !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (
      typeof newPassword !== 'string' ||
      newPassword.length < 8 ||
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      res.status(400).json({
        error: 'New password must be at least 8 characters with uppercase, lowercase, and a number.',
      });
      return;
    }
    store.updatePassword(user.id, newPassword);
    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // Clients list for Developers creating projects/meetings
  app.get('/api/clients', requireAuth, (req: AuthedRequest, res) => {
    if (req.currentUser!.role !== 'Developer') {
      res.status(403).json({ error: 'Only Developers can browse registered clients.' });
      return;
    }
    res.json({ clients: store.getUsersByRole('Client') });
  });

  // Projects
  app.get('/api/projects', requireAuth, (req: AuthedRequest, res) => {
    res.json({ projects: store.getProjectsForUser(req.currentUser!) });
  });

  app.post('/api/projects', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role !== 'Developer') {
      res.status(403).json({ error: 'Only Developers can create projects.' });
      return;
    }
    const { name, description, clientEmail } = req.body as {
      name?: string;
      description?: string;
      clientEmail?: string;
    };
    if (!name || name.trim().length < 3) {
      res.status(400).json({ error: 'Project name must be at least 3 characters.' });
      return;
    }
    const result = store.createProject({
      developer: user,
      name,
      description: description || '',
      clientEmail: clientEmail || '',
    });
    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json({ project: result.project });
  });

  app.get('/api/projects/:id', requireAuth, (req: AuthedRequest, res) => {
    const projId = String(req.params.id);
    const project = store.getProjectByIdForUser(projId, req.currentUser!);
    if (!project) {
      res.status(403).json({ error: 'Project not found or unauthorized.' });
      return;
    }
    const meetings = store
      .getMeetingsForUser(req.currentUser!)
      .filter((m: { projectId: string }) => m.projectId === projId);
    const requirements = store.getRequirementsForProject(projId, req.currentUser!) || [];
    res.json({ project, meetings, requirements });
  });

  // Meetings & Invitations
  app.get('/api/meetings', requireAuth, (req: AuthedRequest, res) => {
    res.json({ meetings: store.getMeetingsForUser(req.currentUser!) });
  });

  app.post('/api/meetings', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role !== 'Developer') {
      res.status(403).json({ error: 'Only Developers can create and schedule project meetings.' });
      return;
    }
    const { title, projectId, clientEmail, description, scheduledDate, scheduledTime } = req.body as {
      title?: string;
      projectId?: string;
      clientEmail?: string;
      description?: string;
      scheduledDate?: string;
      scheduledTime?: string;
    };
    if (!title || title.trim().length < 3) {
      res.status(400).json({ error: 'Meeting title is required (min 3 characters).' });
      return;
    }
    if (!projectId) {
      res.status(400).json({ error: 'Please select a project.' });
      return;
    }
    const result = store.createMeeting({
      host: user,
      title,
      projectId,
      clientEmail,
      description,
      scheduledDate,
      scheduledTime,
    });
    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    if (result.notification) {
      sendToUser(result.notification.userId, {
        type: 'notification:new',
        notification: result.notification,
      });
    }
    res.status(201).json({ meeting: result.meeting });
  });

  app.post('/api/meetings/resolve', requireAuth, (req: AuthedRequest, res) => {
    const { codeOrToken } = req.body as { codeOrToken?: string };
    const result = store.resolveMeetingByCodeOrToken(codeOrToken, req.currentUser!);
    if ('error' in result) {
      res.status(result.status ?? 404).json({ error: result.error });
      return;
    }
    res.json({ meeting: result.meeting });
  });

  app.get('/api/meetings/:id', requireAuth, (req: AuthedRequest, res) => {
    const meeting = store.getMeetingIfAuthorized(String(req.params.id), req.currentUser!);
    if (!meeting) {
      res.status(403).json({ error: 'Meeting not found or unauthorized.' });
      return;
    }
    res.json({ meeting: store.hydrateMeeting(meeting) });
  });

  app.post('/api/meetings/:id/start', requireAuth, (req: AuthedRequest, res) => {
    const hydrated = store.markMeetingLive(String(req.params.id), req.currentUser!);
    if (!hydrated) {
      res.status(403).json({ error: 'Meeting not found or unauthorized.' });
      return;
    }
    broadcastToMeetingParticipants(hydrated, { type: 'meeting:updated', meeting: hydrated });
    res.json({ meeting: hydrated });
  });

  app.post('/api/meetings/:id/end', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const meetingId = String(req.params.id);
    const hydrated = store.endMeeting(meetingId, user);
    if (!hydrated) {
      res.status(403).json({ error: 'Meeting not found or unauthorized.' });
      return;
    }

    // Automatically generate AI Meeting Summary if transcript exists and GEMINI_API_KEY is available
    let summary = store.getMeetingSummary(meetingId, user);
    const segments = store.getTranscriptSegments(meetingId, user) || [];
    const reqs = store.getRequirementsForMeeting(meetingId, user) || [];
    let summaryError: string | null = null;

    if (!summary && segments.length > 0) {
      try {
        const aiSummary = await generateMeetingSummaryReport({
          meetingTitle: hydrated.title,
          projectName: hydrated.projectName,
          transcriptSegments: segments,
          requirements: reqs,
        });
        summary = store.saveMeetingSummary({
          meetingId,
          projectId: hydrated.projectId,
          summaryText: aiSummary.summaryText,
          keyDecisions: aiSummary.keyDecisions,
          openActionItems: aiSummary.openActionItems,
          editedByDeveloper: false,
        });
      } catch (err) {
        summaryError = err instanceof Error ? err.message : 'Unable to generate AI summary.';
      }
    }

    broadcastToMeetingParticipants(hydrated, {
      type: 'meeting:ended',
      meeting: hydrated,
      summary,
    });

    res.json({ meeting: hydrated, summary, summaryError });
  });

  // Transcription (Live Audio Chunk via Gemini 3.5 Transcribe + Speaker-Attributed Segment)
  app.get('/api/meetings/:id/transcript', requireAuth, (req: AuthedRequest, res) => {
    const segments = store.getTranscriptSegments(String(req.params.id), req.currentUser!);
    if (!segments) {
      res.status(403).json({ error: 'Meeting not found or unauthorized.' });
      return;
    }
    res.json({ segments });
  });

  app.post('/api/meetings/:id/transcribe-audio', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const meeting = store.getMeetingIfAuthorized(String(req.params.id), user);
    if (!meeting) {
      res.status(403).json({ error: 'Unauthorized meeting access.' });
      return;
    }

    const { base64Audio, mimeType } = req.body as {
      base64Audio?: string;
      mimeType?: string;
    };
    if (typeof base64Audio !== 'string' || base64Audio.length < 20) {
      res.status(400).json({ error: 'Audio payload is empty.' });
      return;
    }

    try {
      const text = await transcribeAudioChunk({
        base64Audio,
        mimeType: mimeType || 'audio/webm',
        speakerName: user.fullName,
        speakerRole: user.role,
      });

      if (!text) {
        res.json({ segment: null, empty: true });
        return;
      }

      const segment = store.addTranscriptSegment({
        meetingId: meeting.id,
        speaker: user,
        transcriptText: text,
        status: 'finalized',
      });

      broadcastToMeetingParticipants(meeting, {
        type: 'transcript:segment',
        meetingId: meeting.id,
        segment,
      });

      res.status(201).json({ segment });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Audio transcription failed.';
      res.status(502).json({ error: message });
    }
  });

  app.post('/api/meetings/:id/transcript-segment', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const meeting = store.getMeetingIfAuthorized(String(req.params.id), user);
    if (!meeting) {
      res.status(403).json({ error: 'Unauthorized meeting access.' });
      return;
    }
    const { transcriptText, status } = req.body as {
      transcriptText?: string;
      status?: string;
    };
    if (typeof transcriptText !== 'string' || !transcriptText.trim()) {
      res.status(400).json({ error: 'Transcript text cannot be empty.' });
      return;
    }

    const segment = store.addTranscriptSegment({
      meetingId: meeting.id,
      speaker: user,
      transcriptText,
      status: status === 'partial' ? 'partial' : 'finalized',
    });

    broadcastToMeetingParticipants(meeting, {
      type: 'transcript:segment',
      meetingId: meeting.id,
      segment,
    });

    res.status(201).json({ segment });
  });

  // Requirement Intelligence & Interview Agent
  app.get('/api/meetings/:id/requirements', requireAuth, (req: AuthedRequest, res) => {
    const requirements = store.getRequirementsForMeeting(String(req.params.id), req.currentUser!);
    if (!requirements) {
      res.status(403).json({ error: 'Unauthorized meeting access.' });
      return;
    }
    const questions = store.getQuestionsForMeeting(String(req.params.id), req.currentUser!) || [];
    res.json({ requirements, questions });
  });

  app.post('/api/meetings/:id/analyze', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const meeting = store.getMeetingIfAuthorized(String(req.params.id), user);
    if (!meeting) {
      res.status(403).json({ error: 'Unauthorized meeting access.' });
      return;
    }
    const segments = store.getTranscriptSegments(meeting.id, user) || [];
    if (segments.length === 0) {
      res.status(400).json({ error: 'No transcript segments available to analyze yet.' });
      return;
    }

    const hydrated = store.hydrateMeeting(meeting);
    const existingReqs = store.getRequirementsForMeeting(meeting.id, user) || [];
    const existingQuestions = store.getQuestionsForMeeting(meeting.id, user) || [];

    try {
      const analysis = await analyzeTranscriptForRequirements({
        projectName: hydrated.projectName,
        meetingTitle: hydrated.title,
        transcriptSegments: segments,
        existingRequirements: existingReqs,
        existingQuestions,
      });

      const createdReqs = store.addExtractedRequirements(
        meeting,
        analysis.extractedRequirements || [],
      );
      const createdQuestions = store.addSuggestedQuestions(
        meeting.id,
        analysis.suggestedQuestions || [],
      );

      for (const reqItem of createdReqs) {
        broadcastToMeetingParticipants(meeting, {
          type: 'requirement:created',
          meetingId: meeting.id,
          requirement: reqItem,
        });
      }
      for (const qItem of createdQuestions) {
        broadcastToMeetingParticipants(meeting, {
          type: 'question:suggested',
          meetingId: meeting.id,
          question: qItem,
        });
      }

      if (createdReqs.length > 0) {
        const devId = meeting.hostId;
        const notif = store.addNotification({
          userId: devId,
          type: 'requirement_identified',
          title: `${createdReqs.length} new requirement candidate${createdReqs.length > 1 ? 's' : ''} identified`,
          description: `Analyzed transcript for ${hydrated.title}. Review and confirm specifications.`,
          meetingId: meeting.id,
          projectId: meeting.projectId,
        });
        store.persist();
        sendToUser(devId, { type: 'notification:new', notification: notif });
      }

      res.json({
        createdRequirements: createdReqs,
        createdQuestions,
        requirements: store.getRequirementsForMeeting(meeting.id, user),
        questions: store.getQuestionsForMeeting(meeting.id, user),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Requirement intelligence analysis failed.';
      res.status(502).json({ error: message });
    }
  });

  app.patch('/api/requirements/:id', requireAuth, (req: AuthedRequest, res) => {
    const result = store.updateRequirement(String(req.params.id), req.currentUser!, req.body || {});
    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    const meeting = store.getMeetingIfAuthorized(result.requirement.meetingId, req.currentUser!);
    if (meeting) {
      broadcastToMeetingParticipants(meeting, {
        type: 'requirement:updated',
        meetingId: meeting.id,
        requirement: result.requirement,
      });
    }
    res.json({ requirement: result.requirement });
  });

  app.post('/api/questions/:id/ask', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role !== 'Developer') {
      res.status(403).json({ error: 'Only Developers can send interview clarification questions.' });
      return;
    }
    const result = store.askQuestion(String(req.params.id), user);
    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    const meeting = store.getMeetingIfAuthorized(result.question.meetingId, user);
    if (meeting) {
      broadcastToMeetingParticipants(meeting, {
        type: 'question:asked',
        meetingId: meeting.id,
        question: result.question,
      });
    }
    res.json({ question: result.question });
  });

  app.post('/api/questions/:id/answer', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const { answerText } = req.body as { answerText?: string };
    if (typeof answerText !== 'string' || !answerText.trim()) {
      res.status(400).json({ error: 'Answer text cannot be empty.' });
      return;
    }

    const qId = String(req.params.id);
    // Find question to inspect linked requirement before saving
    const resultPre = store.askQuestion(qId, user);
    if ('error' in resultPre) {
      res.status(resultPre.status ?? 400).json({ error: resultPre.error });
      return;
    }
    const q = resultPre.question;
    let refinement = null;
    if (q.requirementId) {
      const reqs = store.getRequirementsForMeeting(q.meetingId, user) || [];
      const linkedReq = reqs.find((r: { requirementId: string }) => r.requirementId === q.requirementId);
      if (linkedReq) {
        try {
          refinement = await refineRequirementWithAnswer({
            requirementText: linkedReq.requirementText,
            requirementType: linkedReq.requirementType,
            questionText: q.questionText,
            answerText,
          });
        } catch {
          // Proceed storing raw answer even if refinement is unavailable
          refinement = null;
        }
      }
    }

    const result = store.answerQuestion(qId, user, answerText, refinement);
    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }

    const meeting = store.getMeetingIfAuthorized(result.question.meetingId, user);
    if (meeting) {
      broadcastToMeetingParticipants(meeting, {
        type: 'question:answered',
        meetingId: meeting.id,
        question: result.question,
        updatedRequirement: result.updatedRequirement,
      });
    }

    res.json({ question: result.question, updatedRequirement: result.updatedRequirement });
  });

  // Recordings
  app.post('/api/meetings/:id/recordings', requireAuth, (req: AuthedRequest, res) => {
    const { base64Data, mimeType, durationSeconds } = req.body as {
      base64Data?: string;
      mimeType?: string;
      durationSeconds?: number;
    };
    if (typeof base64Data !== 'string' || !base64Data) {
      res.status(400).json({ error: 'Recording data is missing.' });
      return;
    }
    const result = store.saveRecording({
      meetingId: String(req.params.id),
      user: req.currentUser!,
      base64Data,
      mimeType,
      durationSeconds,
    });
    if ('error' in result) {
      res.status(result.status ?? 400).json({ error: result.error });
      return;
    }
    res.status(201).json({ recording: result.recording });
  });

  app.get('/api/recordings/:id', requireAuth, (req: AuthedRequest, res) => {
    const found = store.getRecordingForUser(String(req.params.id), req.currentUser!);
    if (!found) {
      res.status(404).json({ error: 'Recording not found or unauthorized.' });
      return;
    }
    res.setHeader('Content-Type', found.rec.mimeType);
    res.sendFile(found.filePath);
  });

  // Summaries
  app.get('/api/meetings/:id/summary', requireAuth, (req: AuthedRequest, res) => {
    const meetingId = String(req.params.id);
    const meeting = store.getMeetingIfAuthorized(meetingId, req.currentUser!);
    if (!meeting) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    const summary = store.getMeetingSummary(meetingId, req.currentUser!);
    const requirements = store.getRequirementsForMeeting(meetingId, req.currentUser!) || [];
    const transcriptSegments = store.getTranscriptSegments(meetingId, req.currentUser!) || [];
    res.json({
      meeting: store.hydrateMeeting(meeting),
      summary,
      requirements,
      transcriptSegments,
    });
  });

  app.post('/api/meetings/:id/summary/generate', requireAuth, async (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const meetingId = String(req.params.id);
    const meeting = store.getMeetingIfAuthorized(meetingId, user);
    if (!meeting) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    const hydrated = store.hydrateMeeting(meeting);
    const segments = store.getTranscriptSegments(meetingId, user) || [];
    const reqs = store.getRequirementsForMeeting(meetingId, user) || [];

    try {
      const aiSummary = await generateMeetingSummaryReport({
        meetingTitle: hydrated.title,
        projectName: hydrated.projectName,
        transcriptSegments: segments,
        requirements: reqs,
      });
      const summary = store.saveMeetingSummary({
        meetingId,
        projectId: hydrated.projectId,
        summaryText: aiSummary.summaryText,
        keyDecisions: aiSummary.keyDecisions,
        openActionItems: aiSummary.openActionItems,
        editedByDeveloper: false,
      });
      res.json({ summary });
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to generate meeting summary.',
      });
    }
  });

  app.patch('/api/meetings/:id/summary', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    if (user.role !== 'Developer') {
      res.status(403).json({ error: 'Only Developers can edit meeting summaries.' });
      return;
    }
    const meetingId = String(req.params.id);
    const meeting = store.getMeetingIfAuthorized(meetingId, user);
    if (!meeting) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    const { summaryText, keyDecisions, openActionItems } = req.body as {
      summaryText?: string;
      keyDecisions?: string[];
      openActionItems?: string[];
    };
    if (typeof summaryText !== 'string' || !summaryText.trim()) {
      res.status(400).json({ error: 'Summary text cannot be empty.' });
      return;
    }
    const summary = store.saveMeetingSummary({
      meetingId,
      projectId: meeting.projectId,
      summaryText: summaryText.trim(),
      keyDecisions,
      openActionItems,
      editedByDeveloper: true,
    });
    res.json({ summary });
  });

  // In-Meeting Chat
  app.get('/api/meetings/:id/chat', requireAuth, (req: AuthedRequest, res) => {
    const messages = store.getMeetingChatMessages(String(req.params.id), req.currentUser!);
    if (!messages) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    res.json({ messages });
  });

  app.post('/api/meetings/:id/chat', requireAuth, (req: AuthedRequest, res) => {
    const user = req.currentUser!;
    const meeting = store.getMeetingIfAuthorized(String(req.params.id), user);
    if (!meeting) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    const { content, attachment } = req.body as { content?: string; attachment?: unknown };
    const validatedAttachment = store.validateAttachment(attachment);
    if (validatedAttachment && 'error' in validatedAttachment) {
      res.status(400).json({ error: validatedAttachment.error });
      return;
    }
    if ((!content || !content.trim()) && !validatedAttachment) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const message = store.addMeetingChatMessage({
      meetingId: meeting.id,
      sender: user,
      content: content || '',
      attachment: validatedAttachment,
    });

    broadcastToMeetingParticipants(meeting, {
      type: 'chat:message',
      meetingId: meeting.id,
      message,
    });

    res.status(201).json({ message });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    res.json({ notifications: store.getNotificationsForUser(req.currentUser!.id) });
  });

  app.patch('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const notif = store.markNotificationRead(String(req.params.id), req.currentUser!.id);
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    res.json({ notification: notif });
  });

  app.post('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res) => {
    store.markAllNotificationsRead(req.currentUser!.id);
    res.json({ ok: true });
  });

  // Vite dev middleware or production static
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`OmniBridge Sync server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start OmniBridge Sync server:', err);
  process.exit(1);
});
