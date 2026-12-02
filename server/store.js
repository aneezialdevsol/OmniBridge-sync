import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'omnibridge-store.json');
export const RECORDINGS_DIR = path.join(DATA_DIR, 'recordings');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const ALLOWED_ATTACHMENT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/markdown',
]);

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSessionToken(userId) {
  const issuedAt = Date.now().toString(36);
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${userId}.${issuedAt}.${nonce}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [userId, issuedAt, nonce, sig] = parts;
  if (!userId || !issuedAt || !nonce || !sig) return null;
  const payload = `${userId}.${issuedAt}.${nonce}`;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig, 'hex');
  const expectedBuf = Buffer.from(expectedSig, 'hex');
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  return userId;
}

function buildSeedState() {
  const now = Date.now();
  const minsAgo = (m) => new Date(now - m * 60_000).toISOString();
  const hoursAgo = (h) => new Date(now - h * 3_600_000).toISOString();
  const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString();
  const daysFromNow = (d) => new Date(now + d * 86_400_000).toISOString().slice(0, 10);

  const users = [
    {
      id: 'user-dev-anees',
      fullName: 'Anees Tariq',
      email: 'anees.dev@omnibridge.demo',
      role: 'Developer',
      avatarUrl: '/src/assets/images/avatar_developer_anees_1796223300194.jpg',
      title: 'Lead Systems Engineer',
      bio: 'Translating live client discussions into verified functional and non-functional software specifications.',
      preferences: {
        showOnlineStatus: true,
        sendReadReceipts: true,
        pushNotifications: true,
        emailDigest: false,
      },
      isDemo: true,
      passwordHash: '',
      createdAt: daysAgo(45),
      lastSeenAt: minsAgo(2),
    },
    {
      id: 'user-client-sarah',
      fullName: 'Sarah Jenkins',
      email: 'sarah.client@omnibridge.demo',
      role: 'Client',
      avatarUrl: '/src/assets/images/avatar_client_sarah_1796223297747.jpg',
      title: 'VP of Product, FinTrack',
      bio: 'Product owner overseeing appointment booking, FinTrack mobile wallet, and customer onboarding.',
      preferences: {
        showOnlineStatus: true,
        sendReadReceipts: true,
        pushNotifications: true,
        emailDigest: true,
      },
      isDemo: true,
      passwordHash: '',
      createdAt: daysAgo(42),
      lastSeenAt: minsAgo(5),
    },
    {
      id: 'user-dev-marcus',
      fullName: 'Marcus Chen',
      email: 'marcus.dev@omnibridge.demo',
      role: 'Developer',
      avatarUrl: '/src/assets/images/avatar_developer_marcus_1796223300343.jpg',
      title: 'Mobile & WebRTC Architect',
      bio: 'Building resilient mobile architectures, audio capture pipelines, and secure APIs.',
      preferences: {
        showOnlineStatus: true,
        sendReadReceipts: true,
        pushNotifications: true,
        emailDigest: false,
      },
      isDemo: true,
      passwordHash: '',
      createdAt: daysAgo(38),
      lastSeenAt: hoursAgo(1),
    },
    {
      id: 'user-client-elena',
      fullName: 'Elena Rostova',
      email: 'elena.client@omnibridge.demo',
      role: 'Client',
      avatarUrl: '',
      title: 'Clinical Operations Director',
      bio: 'Coordinating clinical intake workflow requirements for MedPortal Patient Onboarding.',
      preferences: {
        showOnlineStatus: true,
        sendReadReceipts: true,
        pushNotifications: true,
        emailDigest: false,
      },
      isDemo: true,
      passwordHash: '',
      createdAt: daysAgo(30),
      lastSeenAt: hoursAgo(3),
    },
  ];

  const projects = [
    {
      id: 'proj-booking',
      name: 'Appointment Booking Platform',
      description:
        'Online customer booking system with live time-slot selection, email/SMS confirmations, and cancellation policies.',
      clientId: 'user-client-sarah',
      developerId: 'user-dev-anees',
      status: 'Active',
      completedTasks: 7,
      pendingTasks: 3,
      createdAt: daysAgo(14),
    },
    {
      id: 'proj-medportal',
      name: 'MedPortal Patient Onboarding',
      description:
        'HIPAA-aligned clinical intake portal with offline attachment queueing and nurse verification workflows.',
      clientId: 'user-client-elena',
      developerId: 'user-dev-anees',
      status: 'Active',
      completedTasks: 5,
      pendingTasks: 4,
      createdAt: daysAgo(10),
    },
    {
      id: 'proj-fintrack',
      name: 'FinTrack Mobile Wallet',
      description:
        'Biometric transfer approval rules, webhook retry backoff, and session timeout compliance.',
      clientId: 'user-client-sarah',
      developerId: 'user-dev-marcus',
      status: 'In Review',
      completedTasks: 9,
      pendingTasks: 2,
      createdAt: daysAgo(22),
    },
  ];

  const meetings = [
    {
      id: 'mtg-001',
      meetingCode: 'OMB-2026-001',
      invitationToken: 'omb-tok-booking-live-001',
      title: 'Booking Flow & Notification Scope',
      description:
        'Live requirement discovery session covering customer time-slot selection, confirmation delivery, and performance expectations.',
      projectId: 'proj-booking',
      hostId: 'user-dev-anees',
      participantIds: ['user-dev-anees', 'user-client-sarah'],
      scheduledDate: daysFromNow(0),
      scheduledTime: '14:30',
      status: 'Scheduled',
      startedAt: null,
      endedAt: null,
      createdAt: daysAgo(1),
    },
    {
      id: 'mtg-002',
      meetingCode: 'OMB-2026-002',
      invitationToken: 'omb-tok-booking-kickoff-002',
      title: 'Appointment Booking Discovery Call',
      description: 'Initial stakeholder interview establishing core customer booking flows and SLA targets.',
      projectId: 'proj-booking',
      hostId: 'user-dev-anees',
      participantIds: ['user-dev-anees', 'user-client-sarah'],
      scheduledDate: daysAgo(2).slice(0, 10),
      scheduledTime: '09:30',
      status: 'Completed',
      startedAt: daysAgo(2),
      endedAt: new Date(new Date(daysAgo(2)).getTime() + 28 * 60_000).toISOString(),
      createdAt: daysAgo(3),
    },
    {
      id: 'mtg-003',
      meetingCode: 'OMB-2026-003',
      invitationToken: 'omb-tok-medportal-intake-003',
      title: 'Offline Intake & Document Upload Sync',
      description: 'Review nurse tablet offline upload behavior and encryption requirements.',
      projectId: 'proj-medportal',
      hostId: 'user-dev-anees',
      participantIds: ['user-dev-anees', 'user-client-elena'],
      scheduledDate: daysFromNow(1),
      scheduledTime: '11:00',
      status: 'Scheduled',
      startedAt: null,
      endedAt: null,
      createdAt: hoursAgo(10),
    },
  ];

  const transcriptSegments = [
    {
      segmentId: 'seg-201',
      meetingId: 'mtg-002',
      speakerId: 'user-client-sarah',
      speakerName: 'Sarah Jenkins',
      speakerRole: 'Client',
      transcriptText: 'I want a website where customers can book appointments online without calling our front desk.',
      startTimestamp: '09:30:12',
      endTimestamp: '09:30:19',
      transcriptionStatus: 'finalized',
      createdAt: daysAgo(2),
    },
    {
      segmentId: 'seg-202',
      meetingId: 'mtg-002',
      speakerId: 'user-dev-anees',
      speakerName: 'Anees Tariq',
      speakerRole: 'Developer',
      transcriptText: 'Should customers select from available time slots in real time?',
      startTimestamp: '09:30:24',
      endTimestamp: '09:30:29',
      transcriptionStatus: 'finalized',
      createdAt: daysAgo(2),
    },
    {
      segmentId: 'seg-203',
      meetingId: 'mtg-002',
      speakerId: 'user-client-sarah',
      speakerName: 'Sarah Jenkins',
      speakerRole: 'Client',
      transcriptText: 'Yes, customers should select from available slots and receive a confirmation email immediately. Also, the website should be very fast.',
      startTimestamp: '09:30:38',
      endTimestamp: '09:30:51',
      transcriptionStatus: 'finalized',
      createdAt: daysAgo(2),
    },
  ];

  const requirements = [
    {
      requirementId: 'req-001',
      code: 'FR-001',
      projectId: 'proj-booking',
      meetingId: 'mtg-002',
      requirementText: 'Customers shall be able to browse available time slots and book appointments online.',
      requirementType: 'Functional',
      ambiguityStatus: 'Clear',
      ambiguityIssue: '',
      missingInformation: '',
      approvalStatus: 'Confirmed',
      confidenceScore: 0.96,
      sourceTranscriptSegmentIds: ['seg-201', 'seg-203'],
      createdAt: daysAgo(2),
      updatedAt: daysAgo(1),
    },
    {
      requirementId: 'req-002',
      code: 'FR-002',
      projectId: 'proj-booking',
      meetingId: 'mtg-002',
      requirementText: 'The system shall send a booking confirmation email immediately after an appointment is confirmed.',
      requirementType: 'Functional',
      ambiguityStatus: 'Clear',
      ambiguityIssue: '',
      missingInformation: '',
      approvalStatus: 'Confirmed',
      confidenceScore: 0.94,
      sourceTranscriptSegmentIds: ['seg-203'],
      createdAt: daysAgo(2),
      updatedAt: daysAgo(1),
    },
    {
      requirementId: 'req-003',
      code: 'NFR-001',
      projectId: 'proj-booking',
      meetingId: 'mtg-002',
      requirementText: 'The appointment booking website should provide fast page and slot-lookup responses.',
      requirementType: 'Non-Functional',
      ambiguityStatus: 'Ambiguous',
      ambiguityIssue: 'Vague performance expectation ("very fast").',
      missingInformation: 'Target response latency (e.g., < 500ms) and expected concurrent user load.',
      approvalStatus: 'Needs Clarification',
      confidenceScore: 0.89,
      sourceTranscriptSegmentIds: ['seg-203'],
      createdAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
    {
      requirementId: 'req-004',
      code: 'FR-003',
      projectId: 'proj-booking',
      meetingId: 'mtg-002',
      requirementText: 'Customers should be able to reschedule or cancel an existing appointment prior to the scheduled window.',
      requirementType: 'Functional',
      ambiguityStatus: 'Ambiguous',
      ambiguityIssue: 'Cancellation cutoff window is unspecified.',
      missingInformation: 'Minimum notice hours required before cancellation and refund/fee rules.',
      approvalStatus: 'Under Review',
      confidenceScore: 0.84,
      sourceTranscriptSegmentIds: ['seg-201'],
      createdAt: daysAgo(2),
      updatedAt: daysAgo(1),
    },
  ];

  const clarificationQuestions = [
    {
      id: 'q-001',
      meetingId: 'mtg-002',
      requirementId: 'req-003',
      questionText: 'What maximum page load time and peak concurrent bookings per minute should we design the server SLA for?',
      rationale: 'Resolves the "very fast" NFR ambiguity into a measurable performance target.',
      status: 'Suggested',
      answerText: '',
      createdAt: daysAgo(2),
      answeredAt: null,
    },
    {
      id: 'q-002',
      meetingId: 'mtg-002',
      requirementId: 'req-002',
      questionText: 'Should customers receive booking confirmation through email only, or SMS as well?',
      rationale: 'Confirms notification channel scope before sprint planning.',
      status: 'Suggested',
      answerText: '',
      createdAt: daysAgo(2),
      answeredAt: null,
    },
  ];

  const meetingSummaries = [
    {
      id: 'sum-002',
      meetingId: 'mtg-002',
      projectId: 'proj-booking',
      summaryText:
        'Sarah Jenkins requested an online appointment booking platform where customers select from live available time slots and receive instant confirmation emails. Two core functional requirements were confirmed, while performance latency targets and cancellation cutoff windows require follow-up clarification.',
      keyDecisions: [
        'Customers select from real-time available time slots instead of requesting callbacks.',
        'Confirmation email triggers automatically upon slot reservation.',
      ],
      openActionItems: [
        'Confirm target API response time and expected concurrent user load (NFR-001).',
        'Define appointment cancellation cutoff policy (FR-003).',
      ],
      editedByDeveloper: false,
      generatedAt: daysAgo(2),
      updatedAt: daysAgo(2),
    },
  ];

  const meetingRecordings = [];

  const chatMessages = [
    {
      id: 'cmsg-001',
      meetingId: 'mtg-001',
      senderId: 'user-dev-anees',
      senderName: 'Anees Tariq',
      senderRole: 'Developer',
      content: 'Hi Sarah, please join using this room when you are ready to finalize the NFR latency targets.',
      createdAt: hoursAgo(2),
    },
    {
      id: 'cmsg-002',
      meetingId: 'mtg-001',
      senderId: 'user-client-sarah',
      senderName: 'Sarah Jenkins',
      senderRole: 'Client',
      content: 'Thanks Anees! I have our operations team estimates ready for the call.',
      createdAt: minsAgo(40),
    },
  ];

  const notifications = [
    {
      id: 'notif-001',
      userId: 'user-client-sarah',
      type: 'meeting_invitation',
      title: 'Meeting invitation: Booking Flow & Notification Scope',
      description: 'Anees Tariq invited you to OMB-2026-001 (Appointment Booking Platform).',
      meetingId: 'mtg-001',
      projectId: 'proj-booking',
      isRead: false,
      createdAt: hoursAgo(3),
    },
    {
      id: 'notif-002',
      userId: 'user-dev-anees',
      type: 'requirement_clarification',
      title: 'Requirement NFR-001 needs clarification',
      description: 'Ambiguity detected: "fast response" lacks a measurable latency target.',
      meetingId: 'mtg-002',
      projectId: 'proj-booking',
      isRead: false,
      createdAt: daysAgo(1),
    },
    {
      id: 'notif-003',
      userId: 'user-dev-anees',
      type: 'summary_generated',
      title: 'Meeting summary ready for OMB-2026-002',
      description: 'Review confirmed and unresolved requirements for Appointment Booking Discovery Call.',
      meetingId: 'mtg-002',
      projectId: 'proj-booking',
      isRead: true,
      createdAt: daysAgo(2),
    },
  ];

  return {
    users,
    projects,
    meetings,
    transcriptSegments,
    requirements,
    clarificationQuestions,
    meetingSummaries,
    meetingRecordings,
    chatMessages,
    notifications,
  };
}

class OmniBridgeStore {
  constructor() {
    this.state = this.load();
  }

  load() {
    try {
      if (fs.existsSync(STORE_FILE)) {
        const raw = fs.readFileSync(STORE_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.meetings)) {
          return parsed;
        }
      }
    } catch {
      // Fall back to fresh seed state
    }
    const seed = buildSeedState();
    this.saveState(seed);
    return seed;
  }

  saveState(stateToSave) {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tempFile = `${STORE_FILE}.tmp`;
      fs.writeFileSync(tempFile, JSON.stringify(stateToSave, null, 2), 'utf-8');
      fs.renameSync(tempFile, STORE_FILE);
    } catch {
      // Ignore non-fatal disk errors
    }
  }

  persist() {
    this.saveState(this.state);
  }

  toPublicUser(user) {
    if (!user) return null;
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      title: user.title,
      bio: user.bio,
      preferences: { ...user.preferences },
      isDemo: Boolean(user.isDemo),
      createdAt: user.createdAt,
    };
  }

  findUserById(id) {
    return this.state.users.find((u) => u.id === id) || null;
  }

  findUserByEmail(email) {
    if (!email) return null;
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized) || null;
  }

  getDemoAccount(accountKey) {
    if (accountKey === 'client') {
      return this.state.users.find((u) => u.id === 'user-client-sarah' && u.isDemo) || null;
    }
    if (accountKey === 'architect') {
      return this.state.users.find((u) => u.id === 'user-dev-marcus' && u.isDemo) || null;
    }
    return this.state.users.find((u) => u.id === 'user-dev-anees' && u.isDemo) || null;
  }

  createUser({ fullName, email, password, role }) {
    const user = {
      id: `user-${crypto.randomUUID()}`,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      role,
      avatarUrl: '',
      title: role === 'Client' ? 'Product Stakeholder' : 'Software Developer',
      bio:
        role === 'Client'
          ? 'Collaborating in live requirement discovery meetings.'
          : 'Leading requirement elicitation and system specification.',
      preferences: {
        showOnlineStatus: true,
        sendReadReceipts: true,
        pushNotifications: true,
        emailDigest: false,
      },
      isDemo: false,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
    };
    this.state.users.push(user);

    // If a new Client signs up, associate them with a sample onboarding project or let them join via invitation
    if (role === 'Client') {
      const sampleProject = {
        id: `proj-${crypto.randomUUID().slice(0, 8)}`,
        name: `${user.fullName.split(' ')[0]}'s Software Initiative`,
        description: 'Client workspace linked with OmniBridge Sync engineering.',
        clientId: user.id,
        developerId: 'user-dev-anees',
        status: 'Active',
        completedTasks: 0,
        pendingTasks: 1,
        createdAt: new Date().toISOString(),
      };
      this.state.projects.push(sampleProject);
    }

    this.addNotification({
      userId: user.id,
      type: 'project_updated',
      title: 'Welcome to OmniBridge Sync',
      description: `Your ${role} workspace is ready. Create or join a live requirement meeting anytime.`,
    });

    this.persist();
    return user;
  }

  updateLastSeen(userId) {
    const user = this.findUserById(userId);
    if (user) {
      user.lastSeenAt = new Date().toISOString();
      this.persist();
    }
  }

  updateUserProfile(userId, updates) {
    const user = this.findUserById(userId);
    if (!user) return null;
    if (typeof updates.fullName === 'string' && updates.fullName.trim().length >= 2) {
      user.fullName = updates.fullName.trim().slice(0, 80);
    }
    if (typeof updates.title === 'string') {
      user.title = updates.title.trim().slice(0, 80);
    }
    if (typeof updates.bio === 'string') {
      user.bio = updates.bio.trim().slice(0, 280);
    }
    if (typeof updates.avatarUrl === 'string') {
      const val = updates.avatarUrl.trim();
      if (
        val === '' ||
        val.startsWith('/src/assets/images/') ||
        /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(val)
      ) {
        user.avatarUrl = val;
      }
    }
    if (updates.preferences && typeof updates.preferences === 'object') {
      user.preferences = {
        ...user.preferences,
        ...(typeof updates.preferences.showOnlineStatus === 'boolean'
          ? { showOnlineStatus: updates.preferences.showOnlineStatus }
          : {}),
        ...(typeof updates.preferences.sendReadReceipts === 'boolean'
          ? { sendReadReceipts: updates.preferences.sendReadReceipts }
          : {}),
        ...(typeof updates.preferences.pushNotifications === 'boolean'
          ? { pushNotifications: updates.preferences.pushNotifications }
          : {}),
        ...(typeof updates.preferences.emailDigest === 'boolean'
          ? { emailDigest: updates.preferences.emailDigest }
          : {}),
      };
    }
    this.persist();
    return user;
  }

  updatePassword(userId, newPassword) {
    const user = this.findUserById(userId);
    if (!user) return false;
    user.passwordHash = hashPassword(newPassword);
    this.persist();
    return true;
  }

  getUsersByRole(role) {
    return this.state.users
      .filter((u) => u.role === role)
      .map((u) => this.toPublicUser(u));
  }

  // Projects
  getProjectsForUser(user) {
    return this.state.projects
      .filter((p) => p.clientId === user.id || p.developerId === user.id)
      .map((p) => this.hydrateProject(p))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getProjectByIdForUser(projectId, user) {
    const proj = this.state.projects.find((p) => p.id === projectId);
    if (!proj) return null;
    if (proj.clientId !== user.id && proj.developerId !== user.id) return null;
    return this.hydrateProject(proj);
  }

  hydrateProject(proj) {
    const client = this.findUserById(proj.clientId);
    const developer = this.findUserById(proj.developerId);
    const projectReqs = this.state.requirements.filter((r) => r.projectId === proj.id);
    const projectMeetings = this.state.meetings.filter((m) => m.projectId === proj.id);
    return {
      ...proj,
      client: client ? this.toPublicUser(client) : null,
      developer: developer ? this.toPublicUser(developer) : null,
      requirementStats: {
        total: projectReqs.length,
        confirmed: projectReqs.filter((r) => r.approvalStatus === 'Confirmed').length,
        needsClarification: projectReqs.filter((r) => r.approvalStatus === 'Needs Clarification').length,
        underReview: projectReqs.filter(
          (r) => r.approvalStatus === 'Under Review' || r.approvalStatus === 'New',
        ).length,
        rejected: projectReqs.filter((r) => r.approvalStatus === 'Rejected').length,
      },
      meetingCount: projectMeetings.length,
    };
  }

  createProject({ developer, name, description, clientEmail }) {
    const client = this.findUserByEmail(clientEmail);
    if (!client || client.role !== 'Client') {
      return {
        error: 'Client email must belong to a registered Client account (e.g. sarah.client@omnibridge.demo).',
        status: 400,
      };
    }
    const project = {
      id: `proj-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      description: description.trim(),
      clientId: client.id,
      developerId: developer.id,
      status: 'Active',
      completedTasks: 0,
      pendingTasks: 0,
      createdAt: new Date().toISOString(),
    };
    this.state.projects.push(project);
    this.addNotification({
      userId: client.id,
      type: 'project_updated',
      title: `Assigned to project: ${project.name}`,
      description: `${developer.fullName} added you as the Client stakeholder.`,
      projectId: project.id,
    });
    this.persist();
    return { project: this.hydrateProject(project) };
  }

  // Meetings & Invitations
  getMeetingsForUser(user) {
    return this.state.meetings
      .filter((m) => m.hostId === user.id || m.participantIds.includes(user.id))
      .map((m) => this.hydrateMeeting(m))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getMeetingIfAuthorized(meetingId, user) {
    const m = this.state.meetings.find((item) => item.id === meetingId);
    if (!m) return null;
    if (m.hostId !== user.id && !m.participantIds.includes(user.id)) return null;
    return m;
  }

  hydrateMeeting(m) {
    const project = this.state.projects.find((p) => p.id === m.projectId) || null;
    const host = this.findUserById(m.hostId);
    const participants = m.participantIds
      .map((pid) => this.findUserById(pid))
      .filter(Boolean)
      .map((u) => this.toPublicUser(u));
    const segmentsCount = this.state.transcriptSegments.filter((s) => s.meetingId === m.id).length;
    const reqsCount = this.state.requirements.filter((r) => r.meetingId === m.id).length;
    const recordings = this.state.meetingRecordings.filter((rec) => rec.meetingId === m.id);
    const summary = this.state.meetingSummaries.find((s) => s.meetingId === m.id) || null;

    return {
      ...m,
      projectName: project ? project.name : 'Project Workspace',
      hostName: host ? host.fullName : 'Host',
      participants,
      transcriptCount: segmentsCount,
      requirementCount: reqsCount,
      hasRecording: recordings.length > 0,
      recordings,
      hasSummary: Boolean(summary),
    };
  }

  createMeeting({ host, title, projectId, clientEmail, description, scheduledDate, scheduledTime }) {
    const project = this.state.projects.find((p) => p.id === projectId);
    if (!project) {
      return { error: 'Selected project not found.', status: 404 };
    }
    if (project.developerId !== host.id && project.clientId !== host.id) {
      return { error: 'You are not authorized to create meetings for this project.', status: 403 };
    }

    let participantUser = clientEmail ? this.findUserByEmail(clientEmail) : this.findUserById(project.clientId);
    if (!participantUser) {
      return {
        error: 'Client email is not registered. Ask the client to register or choose an existing client.',
        status: 400,
      };
    }

    const nextSeq = String(this.state.meetings.length + 1).padStart(3, '0');
    const meetingCode = `OMB-2026-${nextSeq}`;
    const invitationToken = `omb-${crypto.randomBytes(12).toString('hex')}`;
    const participantIds = Array.from(new Set([host.id, participantUser.id]));

    const meeting = {
      id: `mtg-${crypto.randomUUID().slice(0, 8)}`,
      meetingCode,
      invitationToken,
      title: title.trim(),
      description: (description || '').trim(),
      projectId: project.id,
      hostId: host.id,
      participantIds,
      scheduledDate: scheduledDate || new Date().toISOString().slice(0, 10),
      scheduledTime: scheduledTime || '15:00',
      status: 'Scheduled',
      startedAt: null,
      endedAt: null,
      createdAt: new Date().toISOString(),
    };

    this.state.meetings.push(meeting);

    const inviteNotif = this.addNotification({
      userId: participantUser.id,
      type: 'meeting_invitation',
      title: `Meeting invitation: ${meeting.title}`,
      description: `${host.fullName} invited you (${meetingCode}) for ${project.name}.`,
      meetingId: meeting.id,
      projectId: project.id,
    });

    this.persist();
    return { meeting: this.hydrateMeeting(meeting), notification: inviteNotif };
  }

  resolveMeetingByCodeOrToken(codeOrToken, user) {
    const clean = (codeOrToken || '').trim();
    if (!clean) {
      return { error: 'Please enter a Meeting ID or invitation token.', status: 400 };
    }

    // Extract token if full URL was pasted
    let extracted = clean;
    try {
      if (clean.startsWith('http://') || clean.startsWith('https://')) {
        const parsed = new URL(clean);
        extracted =
          parsed.searchParams.get('meeting') ||
          parsed.pathname.split('/').filter(Boolean).pop() ||
          clean;
      }
    } catch {
      // Use raw input
    }

    const meeting = this.state.meetings.find(
      (m) =>
        m.invitationToken === extracted ||
        m.meetingCode.toLowerCase() === extracted.toLowerCase() ||
        m.id === extracted,
    );

    if (!meeting) {
      return { error: 'Meeting invitation or ID was not found.', status: 404 };
    }

    const isParticipant = meeting.hostId === user.id || meeting.participantIds.includes(user.id);
    if (!isParticipant) {
      return {
        error: 'Access denied. Only invited project participants can join this private meeting.',
        status: 403,
      };
    }

    if (meeting.status === 'Cancelled') {
      return { error: 'This meeting invitation has been revoked.', status: 410 };
    }

    return { meeting: this.hydrateMeeting(meeting) };
  }

  markMeetingLive(meetingId, user) {
    const meeting = this.getMeetingIfAuthorized(meetingId, user);
    if (!meeting) return null;
    if (meeting.status === 'Scheduled') {
      meeting.status = 'Live';
      meeting.startedAt = meeting.startedAt || new Date().toISOString();
      this.persist();
    }
    return this.hydrateMeeting(meeting);
  }

  endMeeting(meetingId, user) {
    const meeting = this.getMeetingIfAuthorized(meetingId, user);
    if (!meeting) return null;
    if (meeting.status !== 'Completed') {
      meeting.status = 'Completed';
      meeting.startedAt = meeting.startedAt || meeting.createdAt;
      meeting.endedAt = new Date().toISOString();
      this.persist();
    }
    return this.hydrateMeeting(meeting);
  }

  // Transcripts
  getTranscriptSegments(meetingId, user) {
    if (!this.getMeetingIfAuthorized(meetingId, user)) return null;
    return this.state.transcriptSegments.filter((s) => s.meetingId === meetingId);
  }

  addTranscriptSegment({
    meetingId,
    speaker,
    transcriptText,
    startTimestamp = '',
    endTimestamp = '',
    status = 'finalized',
  }) {
    const segment = {
      segmentId: `seg-${crypto.randomUUID().slice(0, 8)}`,
      meetingId,
      speakerId: speaker.id,
      speakerName: speaker.fullName,
      speakerRole: speaker.role,
      transcriptText: transcriptText.trim(),
      startTimestamp: startTimestamp || new Date().toTimeString().slice(0, 8),
      endTimestamp: endTimestamp || new Date().toTimeString().slice(0, 8),
      transcriptionStatus: status,
      createdAt: new Date().toISOString(),
    };
    this.state.transcriptSegments.push(segment);
    this.persist();
    return segment;
  }

  // Requirements & Interview Questions
  getRequirementsForMeeting(meetingId, user) {
    if (!this.getMeetingIfAuthorized(meetingId, user)) return null;
    return this.state.requirements.filter((r) => r.meetingId === meetingId);
  }

  getRequirementsForProject(projectId, user) {
    if (!this.getProjectByIdForUser(projectId, user)) return null;
    return this.state.requirements.filter((r) => r.projectId === projectId);
  }

  addExtractedRequirements(meeting, extractedList) {
    const projectReqs = this.state.requirements.filter((r) => r.projectId === meeting.projectId);
    let frCount = projectReqs.filter((r) => r.requirementType === 'Functional').length;
    let nfrCount = projectReqs.filter((r) => r.requirementType === 'Non-Functional').length;
    const created = [];

    for (const item of extractedList) {
      const text = (item.requirementText || '').trim();
      if (!text) continue;
      // Guard duplicates
      const duplicate = this.state.requirements.some(
        (r) =>
          r.meetingId === meeting.id &&
          r.requirementText.toLowerCase() === text.toLowerCase(),
      );
      if (duplicate) continue;

      const isNfr =
        item.requirementType === 'Non-Functional' ||
        item.requirementType?.toLowerCase().includes('non');
      const reqType = isNfr ? 'Non-Functional' : 'Functional';
      if (reqType === 'Functional') frCount += 1;
      else nfrCount += 1;
      const code = reqType === 'Functional'
        ? `FR-${String(frCount).padStart(3, '0')}`
        : `NFR-${String(nfrCount).padStart(3, '0')}`;

      const reqObj = {
        requirementId: `req-${crypto.randomUUID().slice(0, 8)}`,
        code,
        projectId: meeting.projectId,
        meetingId: meeting.id,
        requirementText: text,
        requirementType: reqType,
        ambiguityStatus: item.isAmbiguous ? 'Ambiguous' : 'Clear',
        ambiguityIssue: item.isAmbiguous ? (item.ambiguityIssue || 'Requires clarification') : '',
        missingInformation: item.isAmbiguous ? (item.missingInformation || '') : '',
        approvalStatus: item.isAmbiguous ? 'Needs Clarification' : 'New',
        confidenceScore: typeof item.confidenceScore === 'number' ? item.confidenceScore : 0.88,
        sourceTranscriptSegmentIds: Array.isArray(item.sourceSegmentIds) ? item.sourceSegmentIds : [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      this.state.requirements.push(reqObj);
      created.push(reqObj);
    }

    if (created.length > 0) {
      this.persist();
    }
    return created;
  }

  updateRequirement(requirementId, user, updates) {
    const reqObj = this.state.requirements.find((r) => r.requirementId === requirementId);
    if (!reqObj) return { error: 'Requirement not found.', status: 404 };
    const project = this.getProjectByIdForUser(reqObj.projectId, user);
    if (!project) return { error: 'Unauthorized.', status: 403 };
    if (user.role !== 'Developer') {
      return { error: 'Only Developers can approve, reject, or edit requirement statuses.', status: 403 };
    }

    if (typeof updates.requirementText === 'string' && updates.requirementText.trim()) {
      reqObj.requirementText = updates.requirementText.trim();
    }
    if (
      updates.approvalStatus &&
      ['New', 'Needs Clarification', 'Under Review', 'Confirmed', 'Rejected'].includes(
        updates.approvalStatus,
      )
    ) {
      reqObj.approvalStatus = updates.approvalStatus;
      if (updates.approvalStatus === 'Confirmed') {
        reqObj.ambiguityStatus = 'Clear';
      }
    }
    if (typeof updates.ambiguityIssue === 'string') {
      reqObj.ambiguityIssue = updates.ambiguityIssue;
    }
    reqObj.updatedAt = new Date().toISOString();
    this.persist();
    return { requirement: reqObj };
  }

  getQuestionsForMeeting(meetingId, user) {
    if (!this.getMeetingIfAuthorized(meetingId, user)) return null;
    return this.state.clarificationQuestions.filter((q) => q.meetingId === meetingId);
  }

  addSuggestedQuestions(meetingId, suggestedList) {
    const created = [];
    for (const item of suggestedList) {
      const qText = (item.questionText || '').trim();
      if (!qText) continue;
      const dup = this.state.clarificationQuestions.some(
        (q) => q.meetingId === meetingId && q.questionText.toLowerCase() === qText.toLowerCase(),
      );
      if (dup) continue;
      const matchingReq = this.state.requirements.find(
        (r) =>
          r.meetingId === meetingId &&
          item.targetRequirementText &&
          r.requirementText.toLowerCase().includes(item.targetRequirementText.toLowerCase().slice(0, 24)),
      );
      const q = {
        id: `q-${crypto.randomUUID().slice(0, 8)}`,
        meetingId,
        requirementId: matchingReq ? matchingReq.requirementId : null,
        questionText: qText,
        rationale: (item.rationale || '').trim(),
        status: 'Suggested',
        answerText: '',
        createdAt: new Date().toISOString(),
        answeredAt: null,
      };
      this.state.clarificationQuestions.push(q);
      created.push(q);
    }
    if (created.length > 0) this.persist();
    return created;
  }

  askQuestion(questionId, user) {
    const q = this.state.clarificationQuestions.find((item) => item.id === questionId);
    if (!q) return { error: 'Question not found.', status: 404 };
    if (!this.getMeetingIfAuthorized(q.meetingId, user)) return { error: 'Unauthorized.', status: 403 };
    q.status = 'Asked';
    this.persist();
    return { question: q };
  }

  answerQuestion(questionId, user, answerText, refinement) {
    const q = this.state.clarificationQuestions.find((item) => item.id === questionId);
    if (!q) return { error: 'Question not found.', status: 404 };
    if (!this.getMeetingIfAuthorized(q.meetingId, user)) return { error: 'Unauthorized.', status: 403 };
    q.answerText = answerText.trim();
    q.status = 'Answered';
    q.answeredAt = new Date().toISOString();

    let updatedRequirement = null;
    if (q.requirementId && refinement) {
      const reqObj = this.state.requirements.find((r) => r.requirementId === q.requirementId);
      if (reqObj) {
        reqObj.requirementText = refinement.refinedRequirementText || reqObj.requirementText;
        reqObj.ambiguityStatus = refinement.isStillAmbiguous ? 'Ambiguous' : 'Clear';
        reqObj.ambiguityIssue = refinement.isStillAmbiguous ? refinement.remainingIssue : '';
        reqObj.missingInformation = refinement.isStillAmbiguous ? refinement.missingInformation : '';
        reqObj.approvalStatus = refinement.isStillAmbiguous ? 'Needs Clarification' : 'Under Review';
        reqObj.updatedAt = new Date().toISOString();
        updatedRequirement = reqObj;
      }
    }
    this.persist();
    return { question: q, updatedRequirement };
  }

  // Recordings
  saveRecording({ meetingId, user, base64Data, mimeType, durationSeconds }) {
    const meeting = this.getMeetingIfAuthorized(meetingId, user);
    if (!meeting) return { error: 'Unauthorized.', status: 403 };
    const cleanMime = (mimeType || 'audio/webm').split(';')[0].trim();
    if (!['audio/webm', 'video/webm', 'audio/mp4', 'video/mp4', 'audio/ogg'].includes(cleanMime)) {
      return { error: 'Unsupported recording media format.', status: 400 };
    }

    const buffer = Buffer.from(base64Data, 'base64');
    if (buffer.length === 0 || buffer.length > 25 * 1024 * 1024) {
      return { error: 'Recording must be between 1 byte and 25 MB.', status: 400 };
    }

    if (!fs.existsSync(RECORDINGS_DIR)) {
      fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
    }

    const recId = `rec-${crypto.randomUUID().slice(0, 8)}`;
    const ext = cleanMime.includes('mp4') ? 'mp4' : cleanMime.includes('ogg') ? 'ogg' : 'webm';
    const fileName = `${meeting.meetingCode}-${recId}.${ext}`;
    const filePath = path.resolve(RECORDINGS_DIR, fileName);
    if (!filePath.startsWith(RECORDINGS_DIR + path.sep)) {
      return { error: 'Invalid recording storage path.', status: 400 };
    }

    fs.writeFileSync(filePath, buffer);
    const now = new Date().toISOString();
    const record = {
      id: recId,
      meetingId,
      projectId: meeting.projectId,
      startedAt: new Date(Date.now() - (durationSeconds || 0) * 1000).toISOString(),
      endedAt: now,
      durationSeconds: Number(durationSeconds) || 0,
      consentGrantedBy: user.fullName,
      mimeType: cleanMime,
      fileSize: buffer.length,
      fileName,
      status: 'stored',
    };

    this.state.meetingRecordings.push(record);
    this.persist();
    return { recording: record };
  }

  getRecordingForUser(recordingId, user) {
    const rec = this.state.meetingRecordings.find((r) => r.id === recordingId);
    if (!rec) return null;
    if (!this.getMeetingIfAuthorized(rec.meetingId, user)) return null;
    const filePath = path.resolve(RECORDINGS_DIR, rec.fileName);
    if (!filePath.startsWith(RECORDINGS_DIR + path.sep) || !fs.existsSync(filePath)) {
      return null;
    }
    return { rec, filePath };
  }

  // Meeting Summaries
  getMeetingSummary(meetingId, user) {
    if (!this.getMeetingIfAuthorized(meetingId, user)) return null;
    return this.state.meetingSummaries.find((s) => s.meetingId === meetingId) || null;
  }

  saveMeetingSummary({ meetingId, projectId, summaryText, keyDecisions, openActionItems, editedByDeveloper }) {
    const existing = this.state.meetingSummaries.find((s) => s.meetingId === meetingId);
    const now = new Date().toISOString();
    if (existing) {
      existing.summaryText = summaryText;
      if (Array.isArray(keyDecisions)) existing.keyDecisions = keyDecisions;
      if (Array.isArray(openActionItems)) existing.openActionItems = openActionItems;
      existing.editedByDeveloper = Boolean(editedByDeveloper);
      existing.updatedAt = now;
      this.persist();
      return existing;
    }
    const created = {
      id: `sum-${crypto.randomUUID().slice(0, 8)}`,
      meetingId,
      projectId,
      summaryText,
      keyDecisions: Array.isArray(keyDecisions) ? keyDecisions : [],
      openActionItems: Array.isArray(openActionItems) ? openActionItems : [],
      editedByDeveloper: Boolean(editedByDeveloper),
      generatedAt: now,
      updatedAt: now,
    };
    this.state.meetingSummaries.push(created);
    this.persist();
    return created;
  }

  // Meeting In-Call Chat
  getMeetingChatMessages(meetingId, user) {
    if (!this.getMeetingIfAuthorized(meetingId, user)) return null;
    return this.state.chatMessages.filter((m) => m.meetingId === meetingId);
  }

  addMeetingChatMessage({ meetingId, sender, content, attachment }) {
    const msg = {
      id: `cmsg-${crypto.randomUUID().slice(0, 8)}`,
      meetingId,
      senderId: sender.id,
      senderName: sender.fullName,
      senderRole: sender.role,
      content: content.trim(),
      ...(attachment ? { attachment } : {}),
      createdAt: new Date().toISOString(),
    };
    this.state.chatMessages.push(msg);
    this.persist();
    return msg;
  }

  validateAttachment(input) {
    if (!input) return undefined;
    if (typeof input !== 'object') return { error: 'Invalid attachment payload.' };
    if (
      typeof input.name !== 'string' ||
      typeof input.mimeType !== 'string' ||
      typeof input.dataUrl !== 'string'
    ) {
      return { error: 'Attachment metadata is incomplete.' };
    }
    if (!ALLOWED_ATTACHMENT_MIME_TYPES.has(input.mimeType)) {
      return { error: 'Unsupported file type.' };
    }
    if (input.dataUrl.length > 3_000_000) {
      return { error: 'Attachment exceeds 2 MB limit.' };
    }
    const expectedPrefix = `data:${input.mimeType};base64,`;
    if (!input.dataUrl.startsWith(expectedPrefix)) {
      return { error: 'Invalid attachment encoding.' };
    }
    return {
      id: `att-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name.trim().slice(0, 120) || 'attachment',
      mimeType: input.mimeType,
      size: typeof input.size === 'number' ? input.size : 0,
      dataUrl: input.dataUrl,
    };
  }

  // Notifications
  addNotification({ userId, type, title, description, meetingId = null, projectId = null }) {
    const notif = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      type,
      title,
      description,
      meetingId,
      projectId,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    this.state.notifications.unshift(notif);
    return notif;
  }

  getNotificationsForUser(userId) {
    return this.state.notifications
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  markNotificationRead(notificationId, userId) {
    const notif = this.state.notifications.find((n) => n.id === notificationId && n.userId === userId);
    if (!notif) return null;
    notif.isRead = true;
    this.persist();
    return notif;
  }

  markAllNotificationsRead(userId) {
    for (const n of this.state.notifications) {
      if (n.userId === userId) n.isRead = true;
    }
    this.persist();
  }
}

export const store = new OmniBridgeStore();
