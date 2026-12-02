import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CameraOff,
  Loader2,
  LogIn,
  Mic,
  MicOff,
  RefreshCw,
  Video,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MeetingCard } from '../../components/MeetingCard.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMeeting } from '../../context/MeetingContext.jsx';
import { meetingService } from '../../services/meetingService.js';

export function JoinMeetingScreen({
  preselectedMeeting = null,
  initialToken = '',
  onBack,
  onEnterLiveRoom,
}) {
  const { user } = useAuth();
  const { meetings } = useMeeting();

  const [codeOrToken, setCodeOrToken] = useState(initialToken);
  const [resolvedMeeting, setResolvedMeeting] = useState(preselectedMeeting);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState(null);

  useEffect(() => {
    if (preselectedMeeting) {
      setResolvedMeeting(preselectedMeeting);
      return;
    }
    if (initialToken) {
      handleResolve(initialToken);
    }
  }, [preselectedMeeting, initialToken]);

  const handleResolve = async (input) => {
    const val = (input ?? codeOrToken).trim();
    if (!val) {
      setResolveError('Enter a Meeting ID (e.g. OMB-2026-001) or invitation link.');
      return;
    }
    setResolving(true);
    setResolveError(null);
    try {
      const mtg = await meetingService.resolveInvitation(val);
      setResolvedMeeting(mtg);
    } catch (err) {
      setResolveError(err instanceof Error ? err.message : 'Unable to validate invitation.');
    } finally {
      setResolving(false);
    }
  };

  if (resolvedMeeting) {
    return (
      <PreJoinScreen
        meeting={resolvedMeeting}
        user={user}
        onBack={() => {
          if (preselectedMeeting) onBack();
          else setResolvedMeeting(null);
        }}
        onJoin={(mediaConfig) => onEnterLiveRoom(resolvedMeeting, mediaConfig)}
      />
    );
  }

  const upcomingMeetings = meetings.filter((m) => m.status !== 'Completed');

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3.5">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl hover:bg-slate-100 flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-lg font-bold text-[#172033]">Join Meeting</h1>
            <p className="text-xs text-[#64748B]">
              Enter a Meeting ID, paste an invitation URL, or pick an assigned meeting
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleResolve();
          }}
          className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4"
        >
          <label className="block text-sm font-semibold text-[#172033]">
            Meeting ID or Invitation Link
          </label>
          {resolveError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#EF4444]">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{resolveError}</span>
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={codeOrToken}
              onChange={(e) => setCodeOrToken(e.target.value)}
              placeholder="e.g. OMB-2026-001 or https://.../meeting/..."
              className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
            />
            <button
              type="submit"
              disabled={resolving}
              className="min-h-[46px] px-6 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-sm font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
            >
              {resolving ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              <span>Verify &amp; Continue</span>
            </button>
          </div>
        </form>

        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-[#172033]">
            Your Upcoming Assigned Meetings
          </h2>
          {upcomingMeetings.length === 0 ? (
            <p className="bg-white rounded-2xl border border-slate-200/80 p-6 text-sm text-[#64748B]">
              No upcoming meetings found. Ask your developer for an invitation link or Meeting ID.
            </p>
          ) : (
            <div className="space-y-3">
              {upcomingMeetings.map((mtg) => (
                <MeetingCard
                  key={mtg.id}
                  meeting={mtg}
                  onJoin={(selected) => setResolvedMeeting(selected)}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function PreJoinScreen({ meeting, user, onBack, onJoin }) {
  const [micEnabled, setMicEnabled] = useState(true);
  const [camEnabled, setCamEnabled] = useState(true);
  const [permissionState, setPermissionState] = useState('checking');
  const [permissionError, setPermissionError] = useState(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const requestMedia = async () => {
    setPermissionState('checking');
    setPermissionError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setPermissionState('unavailable');
      setPermissionError(
        'Camera and microphone APIs are unavailable in this browser context. You can still join in audio-fallback / transcript mode.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setPermissionState('granted');
    } catch (err) {
      setPermissionState('denied');
      setPermissionError(
        err instanceof Error
          ? `Media permission unavailable (${err.message}). Allow camera/mic access in browser settings or join with audio/video muted.`
          : 'Camera or microphone access was denied.',
      );
    }
  };

  useEffect(() => {
    requestMedia();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!streamRef.current) return;
    streamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = camEnabled;
    });
    streamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = micEnabled;
    });
  }, [micEnabled, camEnabled]);

  const handleEnter = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    onJoin({
      micEnabled: permissionState === 'granted' ? micEnabled : false,
      camEnabled: permissionState === 'granted' ? camEnabled : false,
    });
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-20">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl hover:bg-slate-100 flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <p className="text-xs font-mono text-[#4F46E5]">{meeting.meetingCode} · Pre-Join Check</p>
            <h1 className="font-display text-lg font-bold text-[#172033]">{meeting.title}</h1>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-slate-900 rounded-3xl overflow-hidden aspect-video relative flex items-center justify-center">
          {permissionState === 'granted' && camEnabled ? (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1]"
            />
          ) : (
            <div className="text-center p-6 text-slate-300 space-y-2">
              <Video className="w-10 h-10 mx-auto text-slate-400" />
              <p className="text-sm font-medium">
                {permissionState === 'checking'
                  ? 'Requesting camera & microphone...'
                  : camEnabled
                    ? 'Camera preview unavailable'
                    : 'Camera turned off'}
              </p>
            </div>
          )}

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMicEnabled((v) => !v)}
              className={`min-w-[48px] min-h-[48px] rounded-2xl flex items-center justify-center transition-colors ${
                micEnabled ? 'bg-white/20 text-white backdrop-blur-md' : 'bg-[#EF4444] text-white'
              }`}
              aria-label={micEnabled ? 'Mute microphone' : 'Unmute microphone'}
            >
              {micEnabled ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => setCamEnabled((v) => !v)}
              className={`min-w-[48px] min-h-[48px] rounded-2xl flex items-center justify-center transition-colors ${
                camEnabled ? 'bg-white/20 text-white backdrop-blur-md' : 'bg-[#EF4444] text-white'
              }`}
              aria-label={camEnabled ? 'Turn off camera' : 'Turn on camera'}
            >
              {camEnabled ? <Camera className="w-5 h-5" /> : <CameraOff className="w-5 h-5" />}
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4">
          <div>
            <p className="text-xs font-medium text-[#4F46E5]">{meeting.projectName}</p>
            <h2 className="font-display text-lg font-bold text-[#172033] mt-1">{meeting.title}</h2>
            <p className="text-xs text-[#64748B] mt-1">
              Joining as <span className="font-semibold text-[#172033]">{user?.fullName}</span> ({user?.role})
            </p>
          </div>

          {permissionError && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <p>{permissionError}</p>
              <button
                type="button"
                onClick={requestMedia}
                className="inline-flex items-center gap-1.5 font-semibold text-[#4F46E5]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Permissions</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleEnter}
            className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#4F46E5]/20"
          >
            <Video className="w-4 h-4" />
            <span>Join Meeting Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}
