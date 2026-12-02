import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  CircleDot,
  FileText,
  ListChecks,
  Loader2,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Radio,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Avatar } from '../../components/Avatar.jsx';
import { RequirementCard } from '../../components/RequirementCard.jsx';
import { TranscriptSegment } from '../../components/TranscriptSegment.jsx';
import { Config } from '../../constants/Config.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMeeting } from '../../context/MeetingContext.jsx';
import { meetingService } from '../../services/meetingService.js';
import { requirementService } from '../../services/requirementService.js';
import { formatDuration, formatMessageTime } from '../../utils/formatDate.js';

export function LiveMeetingScreen({
  meeting,
  initialMediaConfig,
  onLeave,
  onMeetingEnded,
}) {
  const { user } = useAuth();
  const { subscribeWsEvents, sendWsMessage } = useMeeting();

  const [micOn, setMicOn] = useState(Boolean(initialMediaConfig?.micEnabled));
  const [camOn, setCamOn] = useState(Boolean(initialMediaConfig?.camEnabled));
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState('Connecting');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [remotePeers, setRemotePeers] = useState([]);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [mediaNotice, setMediaNotice] = useState(null);

  // Side / Bottom Panel Tabs: 'transcript' | 'requirements' | 'interview' | 'chat'
  const [activePanel, setActivePanel] = useState('transcript');
  const [transcripts, setTranscripts] = useState([]);
  const [transcriptSearch, setTranscriptSearch] = useState('');
  const [highlightedSegId, setHighlightedSegId] = useState(null);

  const [requirements, setRequirements] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');

  // Live Speech-to-Text
  const [isLiveSttActive, setIsLiveSttActive] = useState(false);
  const [sttStatus, setSttStatus] = useState(null);
  const [spokenInput, setSpokenInput] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);
  const [answerDrafts, setAnswerDrafts] = useState({});

  // Recording with Explicit Consent
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingNotice, setRecordingNotice] = useState(null);
  const [remoteRecordingBanner, setRemoteRecordingBanner] = useState(null);

  const [isEndingMeeting, setIsEndingMeeting] = useState(false);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const sttRecorderRef = useRef(null);
  const sttIntervalRef = useRef(null);
  const meetingRecorderRef = useRef(null);
  const recordingChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const audioUploadRef = useRef(null);
  const rootRef = useRef(null);

  const isDeveloper = user?.role === 'Developer';

  // Load initial meeting data & mark live
  useEffect(() => {
    meetingService.startMeeting(meeting.id).catch(() => {});
    Promise.all([
      meetingService.getTranscript(meeting.id),
      requirementService.getMeetingIntelligence(meeting.id),
      meetingService.getChatMessages(meeting.id),
    ])
      .then(([segs, intel, msgs]) => {
        setTranscripts(segs || []);
        setRequirements(intel?.requirements || []);
        setQuestions(intel?.questions || []);
        setChatMessages(msgs || []);
      })
      .catch(() => {});
  }, [meeting.id]);

  // Call duration timer
  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Initialize Local Media & WebRTC Signaling
  useEffect(() => {
    let active = true;

    const createPeerConnection = (peerUserId) => {
      const existing = peerConnectionsRef.current.get(peerUserId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: Config.rtcIceServers });
      peerConnectionsRef.current.set(peerUserId, pc);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendWsMessage({
            type: 'webrtc:ice-candidate',
            meetingId: meeting.id,
            targetUserId: peerUserId,
            candidate: event.candidate,
          });
        }
      };

      pc.ontrack = (event) => {
        if (remoteVideoRef.current && event.streams[0]) {
          remoteVideoRef.current.srcObject = event.streams[0];
          setHasRemoteVideo(true);
          setConnectionStatus('Connected');
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') setConnectionStatus('Connected');
        else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
          setConnectionStatus('Reconnecting');
        }
      };

      return pc;
    };

    const startMediaAndJoin = async () => {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode },
            audio: true,
          });
          if (!active) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          stream.getAudioTracks().forEach((t) => {
            t.enabled = micOn;
          });
          stream.getVideoTracks().forEach((t) => {
            t.enabled = camOn;
          });
          localStreamRef.current = stream;
          if (localVideoRef.current) {
            localVideoRef.current.srcObject = stream;
          }
          setMediaNotice(null);
        } catch {
          setMicOn(false);
          setCamOn(false);
          setMediaNotice(
            'Camera/microphone device unavailable or denied. Live transcript, AI intelligence, and chat remain active.',
          );
        }
      } else {
        setMicOn(false);
        setCamOn(false);
        setMediaNotice(
          'Browser media devices unavailable. Live transcript, AI intelligence, and chat remain active.',
        );
      }

      sendWsMessage({ type: 'room:join', meetingId: meeting.id });
      setConnectionStatus('Waiting for participant');
    };

    startMediaAndJoin();

    const unsubscribe = subscribeWsEvents(async (event) => {
      if (event.meetingId && event.meetingId !== meeting.id) return;

      if (event.type === 'room:peers') {
        const peers = event.peers || [];
        setRemotePeers(peers);
        if (peers.length > 0) {
          setConnectionStatus('Negotiating WebRTC');
          for (const peer of peers) {
            const pc = createPeerConnection(peer.id);
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            sendWsMessage({
              type: 'webrtc:offer',
              meetingId: meeting.id,
              targetUserId: peer.id,
              sdp: offer,
            });
          }
        }
      } else if (event.type === 'room:user-joined' && event.user) {
        setRemotePeers((prev) =>
          prev.some((p) => p.id === event.user.id) ? prev : [...prev, event.user],
        );
        setConnectionStatus('Peer joined');
      } else if (event.type === 'room:user-left' && event.userId) {
        setRemotePeers((prev) => prev.filter((p) => p.id !== event.userId));
        const pc = peerConnectionsRef.current.get(event.userId);
        if (pc) {
          pc.close();
          peerConnectionsRef.current.delete(event.userId);
        }
        setHasRemoteVideo(false);
        setConnectionStatus('Waiting for participant');
      } else if (event.type === 'webrtc:offer' && event.fromUserId && event.sdp) {
        const pc = createPeerConnection(event.fromUserId);
        await pc.setRemoteDescription(new RTCSessionDescription(event.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendWsMessage({
          type: 'webrtc:answer',
          meetingId: meeting.id,
          targetUserId: event.fromUserId,
          sdp: answer,
        });
      } else if (event.type === 'webrtc:answer' && event.fromUserId && event.sdp) {
        const pc = peerConnectionsRef.current.get(event.fromUserId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(event.sdp));
        }
      } else if (event.type === 'webrtc:ice-candidate' && event.fromUserId && event.candidate) {
        const pc = peerConnectionsRef.current.get(event.fromUserId);
        if (pc) {
          await pc.addIceCandidate(new RTCIceCandidate(event.candidate)).catch(() => {});
        }
      } else if (event.type === 'transcript:segment' && event.segment) {
        setTranscripts((prev) =>
          prev.some((s) => s.segmentId === event.segment.segmentId)
            ? prev
            : [...prev, event.segment],
        );
      } else if (event.type === 'requirement:created' && event.requirement) {
        setRequirements((prev) =>
          prev.some((r) => r.requirementId === event.requirement.requirementId)
            ? prev
            : [...prev, event.requirement],
        );
      } else if (event.type === 'requirement:updated' && event.requirement) {
        setRequirements((prev) =>
          prev.map((r) =>
            r.requirementId === event.requirement.requirementId ? event.requirement : r,
          ),
        );
      } else if (event.type === 'question:suggested' && event.question) {
        setQuestions((prev) =>
          prev.some((q) => q.id === event.question.id) ? prev : [...prev, event.question],
        );
      } else if (event.type === 'question:asked' && event.question) {
        setQuestions((prev) =>
          prev.some((q) => q.id === event.question.id)
            ? prev.map((q) => (q.id === event.question.id ? event.question : q))
            : [...prev, event.question],
        );
      } else if (event.type === 'question:answered' && event.question) {
        setQuestions((prev) =>
          prev.map((q) => (q.id === event.question.id ? event.question : q)),
        );
        if (event.updatedRequirement) {
          setRequirements((prev) =>
            prev.map((r) =>
              r.requirementId === event.updatedRequirement.requirementId
                ? event.updatedRequirement
                : r,
            ),
          );
        }
      } else if (event.type === 'chat:message' && event.message) {
        setChatMessages((prev) =>
          prev.some((m) => m.id === event.message.id) ? prev : [...prev, event.message],
        );
      } else if (event.type === 'meeting:recording-state') {
        setRemoteRecordingBanner(
          event.isRecording ? `Recording in progress (started by ${event.userName})` : null,
        );
      } else if (event.type === 'meeting:ended') {
        onMeetingEnded?.(meeting.id);
      }
    });

    return () => {
      active = false;
      unsubscribe();
      sendWsMessage({ type: 'room:leave', meetingId: meeting.id });
      for (const pc of peerConnectionsRef.current.values()) {
        pc.close();
      }
      peerConnectionsRef.current.clear();
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (sttIntervalRef.current) window.clearInterval(sttIntervalRef.current);
      if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current);
    };
  }, [meeting.id]);

  // Media control handlers
  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = next;
      });
    }
    sendWsMessage({
      type: 'meeting:media-state',
      meetingId: meeting.id,
      audioEnabled: next,
      videoEnabled: camOn,
    });
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((t) => {
        t.enabled = next;
      });
    }
    sendWsMessage({
      type: 'meeting:media-state',
      meetingId: meeting.id,
      audioEnabled: micOn,
      videoEnabled: next,
    });
  };

  const switchCamera = async () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);
    if (!navigator.mediaDevices?.getUserMedia || !localStreamRef.current) return;
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: nextMode },
      });
      const newVideoTrack = newStream.getVideoTracks()[0];
      const oldTrack = localStreamRef.current.getVideoTracks()[0];
      if (oldTrack) {
        localStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      if (newVideoTrack) {
        newVideoTrack.enabled = camOn;
        localStreamRef.current.addTrack(newVideoTrack);
        for (const pc of peerConnectionsRef.current.values()) {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
          if (sender) sender.replaceTrack(newVideoTrack);
        }
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = localStreamRef.current;
        }
      }
    } catch {
      // Single camera device on desktop
    }
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      rootRef.current?.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Live Speech-to-Text Chunking via Gemini 3.5 Transcribe
  const startOrStopLiveStt = () => {
    if (isLiveSttActive) {
      if (sttIntervalRef.current) window.clearInterval(sttIntervalRef.current);
      if (sttRecorderRef.current && sttRecorderRef.current.state !== 'inactive') {
        sttRecorderRef.current.stop();
      }
      setIsLiveSttActive(false);
      setSttStatus('Live speech-to-text paused');
      return;
    }

    const audioTracks = localStreamRef.current?.getAudioTracks() || [];
    if (audioTracks.length === 0 || typeof MediaRecorder === 'undefined') {
      setSttStatus('No active microphone stream. Use spoken entry or upload an audio clip below.');
      return;
    }

    const audioStream = new MediaStream(audioTracks);
    const startChunkCapture = () => {
      try {
        const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
        const recorder = new MediaRecorder(audioStream, { mimeType });
        const chunks = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = async () => {
          if (chunks.length === 0) return;
          const blob = new Blob(chunks, { type: mimeType });
          if (blob.size < 400) return;
          const reader = new FileReader();
          reader.onload = async () => {
            if (typeof reader.result !== 'string') return;
            const base64Audio = reader.result.split(',')[1];
            if (!base64Audio) return;
            setSttStatus('Transcribing spoken chunk...');
            try {
              const res = await meetingService.transcribeAudioChunk(meeting.id, {
                base64Audio,
                mimeType,
              });
              setSttStatus(res.segment ? 'Live STT synced' : 'Listening...');
            } catch (err) {
              setSttStatus(err instanceof Error ? err.message : 'Transcription error');
            }
          };
          reader.readAsDataURL(blob);
        };
        sttRecorderRef.current = recorder;
        recorder.start();
        window.setTimeout(() => {
          if (recorder.state === 'recording') recorder.stop();
        }, Config.audioChunkIntervalMs - 500);
      } catch (err) {
        setSttStatus(err instanceof Error ? err.message : 'Recorder error');
      }
    };

    setIsLiveSttActive(true);
    setSttStatus('Listening to microphone...');
    startChunkCapture();
    sttIntervalRef.current = window.setInterval(startChunkCapture, Config.audioChunkIntervalMs);
  };

  const handleUploadAudioFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setSttStatus('Audio file must be under 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const base64Audio = reader.result.split(',')[1];
      setSttStatus('Transcribing uploaded audio with Gemini...');
      try {
        await meetingService.transcribeAudioChunk(meeting.id, {
          base64Audio,
          mimeType: file.type || 'audio/webm',
        });
        setSttStatus('Audio transcribed & added to live transcript.');
      } catch (err) {
        setSttStatus(err instanceof Error ? err.message : 'Transcription failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitSpokenText = async (e) => {
    e.preventDefault();
    if (!spokenInput.trim()) return;
    const content = spokenInput.trim();
    setSpokenInput('');
    await meetingService.addTranscriptSegment(meeting.id, content, 'finalized');
  };

  // Requirement Intelligence Analysis
  const handleAnalyzeRequirements = async () => {
    setAnalysisError(null);
    setIsAnalyzing(true);
    try {
      const res = await requirementService.analyzeMeetingTranscript(meeting.id);
      if (res.requirements) setRequirements(res.requirements);
      if (res.questions) setQuestions(res.questions);
      setActivePanel('requirements');
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateRequirement = async (reqId, updates) => {
    const updated = await requirementService.updateRequirement(reqId, updates);
    setRequirements((prev) => prev.map((r) => (r.requirementId === reqId ? updated : r)));
  };

  const handleAskQuestion = async (qId) => {
    const updated = await requirementService.askQuestion(qId);
    setQuestions((prev) => prev.map((q) => (q.id === qId ? updated : q)));
  };

  const handleAnswerQuestion = async (qId) => {
    const ans = (answerDrafts[qId] || '').trim();
    if (!ans) return;
    const res = await requirementService.answerQuestion(qId, ans);
    setQuestions((prev) => prev.map((q) => (q.id === qId ? res.question : q)));
    if (res.updatedRequirement) {
      setRequirements((prev) =>
        prev.map((r) =>
          r.requirementId === res.updatedRequirement.requirementId ? res.updatedRequirement : r,
        ),
      );
    }
    setAnswerDrafts((prev) => ({ ...prev, [qId]: '' }));
  };

  // Explicit-Consent Meeting Recording
  const startConsentApprovedRecording = () => {
    setShowConsentModal(false);
    setRecordingNotice(null);

    const stream = localStreamRef.current;
    if (!stream || stream.getTracks().length === 0 || typeof MediaRecorder === 'undefined') {
      setRecordingNotice(
        'Cannot start media recording: no active audio/video stream from device.',
      );
      return;
    }

    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : 'audio/mp4';
      const recorder = new MediaRecorder(stream, { mimeType });
      recordingChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordingChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        if (recordingChunksRef.current.length === 0) {
          setRecordingNotice('Recording stopped with empty media buffer.');
          return;
        }
        const blob = new Blob(recordingChunksRef.current, { type: mimeType });
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result !== 'string') return;
          const base64Data = reader.result.split(',')[1];
          setRecordingNotice('Uploading recording to secure server...');
          try {
            const saved = await meetingService.saveRecording(meeting.id, {
              base64Data,
              mimeType,
              durationSeconds: recordingSeconds,
            });
            setRecordingNotice(`Recording confirmed and saved (${saved.fileName}).`);
          } catch (err) {
            setRecordingNotice(
              err instanceof Error ? err.message : 'Server failed to store recording.',
            );
          }
        };
        reader.readAsDataURL(blob);
      };

      meetingRecorderRef.current = recorder;
      recorder.start(1000);
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
      sendWsMessage({ type: 'meeting:recording-state', meetingId: meeting.id, isRecording: true });
    } catch (err) {
      setRecordingNotice(err instanceof Error ? err.message : 'Unable to start recording.');
    }
  };

  const stopRecording = () => {
    if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current);
    if (meetingRecorderRef.current && meetingRecorderRef.current.state !== 'inactive') {
      meetingRecorderRef.current.stop();
    }
    setIsRecording(false);
    sendWsMessage({ type: 'meeting:recording-state', meetingId: meeting.id, isRecording: false });
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    await meetingService.sendChatMessage(meeting.id, { content: text });
  };

  const handleEndOrLeave = async () => {
    if (isRecording) stopRecording();
    if (isDeveloper) {
      setIsEndingMeeting(true);
      try {
        await meetingService.endMeeting(meeting.id);
        onMeetingEnded?.(meeting.id);
      } finally {
        setIsEndingMeeting(false);
      }
    } else {
      onLeave?.();
    }
  };

  const filteredTranscripts = useMemo(() => {
    const q = transcriptSearch.trim().toLowerCase();
    if (!q) return transcripts;
    return transcripts.filter(
      (s) =>
        s.transcriptText.toLowerCase().includes(q) ||
        s.speakerName.toLowerCase().includes(q) ||
        s.speakerRole.toLowerCase().includes(q),
    );
  }, [transcripts, transcriptSearch]);

  const jumpToSegment = (segId) => {
    setActivePanel('transcript');
    setHighlightedSegId(segId);
    window.setTimeout(() => {
      document.getElementById(`segment-${segId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 100);
  };

  const askedQuestionsForClient = questions.filter((q) => q.status === 'Asked');

  return (
    <div ref={rootRef} className="h-screen w-full bg-[#0F172A] text-white flex flex-col overflow-hidden">
      {/* Top Meeting Bar */}
      <header className="px-4 py-2.5 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span className="font-mono font-semibold text-indigo-300">{meeting.meetingCode}</span>
            <span aria-hidden="true">·</span>
            <span>{connectionStatus}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatDuration(elapsedSeconds)}</span>
          </div>
          <h1 className="font-display text-sm sm:text-base font-semibold truncate">{meeting.title}</h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(isRecording || remoteRecordingBanner) && (
            <span className="px-2.5 py-1 rounded-lg bg-red-500/20 border border-red-400/40 text-red-200 text-xs font-medium inline-flex items-center gap-1.5 tabular-nums">
              <CircleDot className="w-3.5 h-3.5 text-[#EF4444]" />
              <span>REC {isRecording ? formatDuration(recordingSeconds) : ''}</span>
            </span>
          )}

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Workspace: Video Area + Intelligence Panel */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Video Call Stage */}
        <section className="lg:col-span-7 relative bg-slate-950 flex flex-col justify-between min-h-[240px] sm:min-h-[320px] lg:min-h-0 overflow-hidden">
          {remoteRecordingBanner && !isRecording && (
            <div className="bg-red-600/90 text-white text-xs px-4 py-1.5 text-center font-medium">
              {remoteRecordingBanner}
            </div>
          )}

          {mediaNotice && (
            <div className="bg-amber-500/15 border-b border-amber-400/30 text-amber-100 text-xs px-4 py-2 text-center">
              {mediaNotice}
            </div>
          )}

          {/* Client Asked Question Prompt Banner */}
          {!isDeveloper && askedQuestionsForClient.length > 0 && (
            <div className="bg-indigo-600/90 text-white text-xs px-4 py-2 flex items-center justify-between gap-2">
              <span className="truncate">
                Developer asks: &ldquo;{askedQuestionsForClient[0].questionText}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => setActivePanel('interview')}
                className="px-2.5 py-1 rounded-lg bg-white text-[#4F46E5] font-semibold shrink-0"
              >
                Answer
              </button>
            </div>
          )}

          {/* Remote Video */}
          <div className="flex-1 relative flex items-center justify-center overflow-hidden">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              muted={speakerMuted}
              className={`w-full h-full object-cover ${hasRemoteVideo ? 'block' : 'hidden'}`}
            />

            {!hasRemoteVideo && (
              <div className="text-center p-6 space-y-3">
                <div className="flex items-center justify-center gap-3">
                  {meeting.participants?.map((p) => (
                    <div key={p.id} className="flex flex-col items-center gap-1.5">
                      <Avatar src={p.avatarUrl} name={p.fullName} size="lg" />
                      <span className="text-xs text-slate-300">
                        {p.fullName} ({p.role})
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  {remotePeers.length > 0
                    ? 'WebRTC peer connected. Waiting for remote video track...'
                    : 'WebRTC room active. Share your invitation link so the other participant can join live video.'}
                </p>
              </div>
            )}

            {/* Local Picture-in-Picture Camera Preview */}
            <div className="absolute bottom-3 right-3 w-28 sm:w-36 aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-slate-700 shadow-lg flex items-center justify-center">
              {camOn ? (
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <span className="text-[11px] text-slate-400">Camera Off</span>
              )}
              <span className="absolute bottom-1 left-1.5 text-[10px] bg-black/60 px-1.5 py-0.5 rounded">
                You ({user?.role})
              </span>
            </div>
          </div>

          {/* Bottom Video Controls */}
          <div className="px-3 py-3 bg-slate-900/95 border-t border-slate-800 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleMic}
              aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
              className={`min-w-[44px] min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                micOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-[#EF4444] text-white'
              }`}
            >
              {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span className="hidden sm:inline">{micOn ? 'Mic' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={toggleCam}
              aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
              className={`min-w-[44px] min-h-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-medium transition-colors ${
                camOn ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-[#EF4444] text-white'
              }`}
            >
              {camOn ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
              <span className="hidden sm:inline">{camOn ? 'Camera' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={switchCamera}
              aria-label="Switch camera"
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSpeakerMuted((v) => !v)}
              aria-label={speakerMuted ? 'Unmute speaker' : 'Mute speaker'}
              className={`min-w-[44px] min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center justify-center ${
                speakerMuted ? 'bg-amber-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
            >
              {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={startOrStopLiveStt}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                isLiveSttActive
                  ? 'bg-[#16A34A] text-white'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>{isLiveSttActive ? 'STT On' : 'Live STT'}</span>
            </button>

            <button
              type="button"
              onClick={() => (isRecording ? stopRecording() : setShowConsentModal(true))}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 ${
                isRecording
                  ? 'bg-[#EF4444] text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-white'
              }`}
            >
              {isRecording ? <Square className="w-3.5 h-3.5" /> : <CircleDot className="w-4 h-4" />}
              <span>{isRecording ? 'Stop Rec' : 'Record'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActivePanel('chat')}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium flex items-center justify-center gap-1.5"
            >
              <MessageSquare className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={isEndingMeeting}
              onClick={handleEndOrLeave}
              className="min-h-[44px] px-4 rounded-xl bg-[#EF4444] hover:bg-red-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              {isEndingMeeting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PhoneOff className="w-4 h-4" />
              )}
              <span>{isDeveloper ? 'End & Summarize' : 'Leave'}</span>
            </button>
          </div>
        </section>

        {/* Intelligence & Collaboration Panel */}
        <aside className="lg:col-span-5 bg-[#F8FAFC] text-[#172033] flex flex-col min-h-0 border-t lg:border-t-0 lg:border-l border-slate-200">
          {/* Panel Switcher Tabs */}
          <div className="bg-white border-b border-slate-200 px-3 pt-2.5 pb-2 shrink-0 space-y-2">
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl" role="tablist">
              {[
                { id: 'transcript', label: `Transcript (${transcripts.length})` },
                { id: 'requirements', label: `Reqs (${requirements.length})` },
                { id: 'interview', label: `Q&A (${questions.length})` },
                { id: 'chat', label: `Chat (${chatMessages.length})` },
              ].map((tab) => {
                const active = activePanel === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActivePanel(tab.id)}
                    className={`min-h-[36px] px-1.5 rounded-lg text-[11px] font-semibold truncate transition-colors ${
                      active
                        ? 'bg-white text-[#4F46E5] shadow-sm'
                        : 'text-[#64748B] hover:text-[#172033]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {recordingNotice && (
              <p className="text-xs text-[#4F46E5] bg-indigo-50 px-3 py-1.5 rounded-lg">
                {recordingNotice}
              </p>
            )}
          </div>

          {/* Panel Content */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {activePanel === 'transcript' && (
              <>
                <div className="px-4 py-2.5 bg-white border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 min-w-[160px]">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={transcriptSearch}
                      onChange={(e) => setTranscriptSearch(e.target.value)}
                      placeholder="Search transcript..."
                      className="w-full min-h-[38px] pl-8 pr-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isAnalyzing || transcripts.length === 0}
                    onClick={handleAnalyzeRequirements}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Analyze Requirements</span>
                  </button>
                </div>

                {sttStatus && (
                  <div className="px-4 py-1.5 bg-indigo-50/70 text-xs text-[#4F46E5] border-b border-indigo-100">
                    {sttStatus}
                  </div>
                )}

                {analysisError && (
                  <div className="mx-4 mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{analysisError}</span>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {filteredTranscripts.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#64748B]">
                      <FileText className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                      <p>Enable Live STT, upload meeting audio, or record a spoken turn below.</p>
                    </div>
                  ) : (
                    filteredTranscripts.map((seg) => (
                      <TranscriptSegment
                        key={seg.segmentId}
                        segment={seg}
                        highlighted={highlightedSegId === seg.segmentId}
                      />
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleSubmitSpokenText}
                  className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    ref={audioUploadRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleUploadAudioFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => audioUploadRef.current?.click()}
                    aria-label="Upload audio clip for Gemini transcription"
                    title="Upload audio clip for Gemini transcription"
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-[#172033] flex items-center justify-center shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                  <input
                    type="text"
                    value={spokenInput}
                    onChange={(e) => setSpokenInput(e.target.value)}
                    placeholder={`Log spoken turn as ${user?.role}...`}
                    className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!spokenInput.trim()}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#4F46E5] disabled:bg-slate-200 text-white flex items-center justify-center shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}

            {activePanel === 'requirements' && (
              <>
                <div className="px-4 py-2.5 bg-white border-b border-slate-200/70 flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#172033]">
                    Live Identified Requirements
                  </p>
                  <button
                    type="button"
                    disabled={isAnalyzing || transcripts.length === 0}
                    onClick={handleAnalyzeRequirements}
                    className="min-h-[36px] px-3 rounded-xl bg-[#4F46E5] disabled:opacity-50 text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    {isAnalyzing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Run AI Extraction</span>
                  </button>
                </div>

                {analysisError && (
                  <div className="mx-4 mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
                    {analysisError}
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {requirements.length === 0 ? (
                    <div className="py-10 text-center text-xs text-[#64748B]">
                      <ListChecks className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                      <p>No requirement candidates extracted yet. Capture transcript and click Run AI Extraction.</p>
                    </div>
                  ) : (
                    requirements.map((req) => (
                      <RequirementCard
                        key={req.requirementId}
                        requirement={req}
                        canReview={isDeveloper}
                        onUpdate={handleUpdateRequirement}
                        onJumpToSegment={jumpToSegment}
                      />
                    ))
                  )}
                </div>
              </>
            )}

            {activePanel === 'interview' && (
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 text-xs text-[#172033]">
                  <p className="font-semibold text-[#4F46E5]">AI Interview Follow-Up Agent</p>
                  <p className="mt-1 text-[#64748B]">
                    {isDeveloper
                      ? 'Send suggested clarification questions to your client. Client answers automatically refine the linked requirement.'
                      : 'Answer clarification questions from your developer to finalize software specifications.'}
                  </p>
                </div>

                {questions.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#64748B]">
                    Run AI Requirement Extraction on the transcript to generate targeted follow-up questions.
                  </p>
                ) : (
                  questions.map((q) => (
                    <div
                      key={q.id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-xs text-[#64748B]">
                        <span className="font-semibold text-[#4F46E5]">{q.status}</span>
                        {q.requirementId && (
                          <span className="font-mono text-[11px]">Linked Req</span>
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#172033]">{q.questionText}</p>
                      {q.rationale && (
                        <p className="text-xs text-[#64748B]">{q.rationale}</p>
                      )}

                      {q.status === 'Suggested' && isDeveloper && (
                        <button
                          type="button"
                          onClick={() => handleAskQuestion(q.id)}
                          className="min-h-[38px] px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-medium"
                        >
                          Ask Client
                        </button>
                      )}

                      {q.status === 'Asked' && (
                        <div className="pt-2 space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={answerDrafts[q.id] || ''}
                              onChange={(e) =>
                                setAnswerDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                              }
                              placeholder="Record client's answer..."
                              className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleAnswerQuestion(q.id)}
                              className="min-h-[40px] px-3.5 rounded-xl bg-[#16A34A] text-white text-xs font-medium"
                            >
                              Save Answer
                            </button>
                          </div>
                        </div>
                      )}

                      {q.status === 'Answered' && q.answerText && (
                        <div className="p-2.5 rounded-xl bg-green-50 border border-green-200 text-xs text-[#16A34A] flex items-start gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>Client Answer: &ldquo;{q.answerText}&rdquo;</span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {activePanel === 'chat' && (
              <>
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {chatMessages.length === 0 ? (
                    <p className="py-10 text-center text-xs text-[#64748B]">
                      Share quick links or notes in the meeting chat.
                    </p>
                  ) : (
                    chatMessages.map((m) => {
                      const mine = m.senderId === user?.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[85%] px-3.5 py-2 rounded-2xl text-xs ${
                              mine
                                ? 'bg-[#4F46E5] text-white rounded-br-sm'
                                : 'bg-white border border-slate-200 text-[#172033] rounded-bl-sm'
                            }`}
                          >
                            <p className="font-semibold opacity-80 mb-0.5">
                              {m.senderName} ({m.senderRole})
                            </p>
                            <p>{m.content}</p>
                            <p className="mt-1 text-[10px] opacity-75 text-right tabular-nums">
                              {formatMessageTime(m.createdAt)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSendChat}
                  className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Send message to meeting room..."
                    className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="min-w-[40px] min-h-[40px] rounded-xl bg-[#4F46E5] disabled:bg-slate-200 text-white flex items-center justify-center"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* Explicit Recording Consent Modal */}
      {showConsentModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white text-[#172033] rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Meeting Recording Consent</h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              By starting recording, all participants are notified with a visible recording indicator. Audio and video streams will be stored securely under project access controls for requirement documentation.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowConsentModal(false)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 text-sm font-medium"
              >
                Decline
              </button>
              <button
                type="button"
                onClick={startConsentApprovedRecording}
                className="min-h-[44px] px-5 rounded-xl bg-[#EF4444] text-white text-sm font-medium"
              >
                I Consent &amp; Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
