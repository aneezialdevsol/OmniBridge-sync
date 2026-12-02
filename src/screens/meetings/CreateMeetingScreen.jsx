import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Share2,
  Video,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMeeting } from '../../context/MeetingContext.jsx';

export function CreateMeetingScreen({
  initialProjectId = '',
  onBack,
  onJoinMeetingNow,
}) {
  const { user } = useAuth();
  const { projects, createMeeting } = useMeeting();

  const [title, setTitle] = useState('');
  const [projectId, setProjectId] = useState(initialProjectId || projects[0]?.id || '');
  const [clientEmail, setClientEmail] = useState('');
  const [description, setDescription] = useState('');
  const [scheduledDate, setScheduledDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduledTime, setScheduledTime] = useState('15:00');
  const [error, setError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdMeeting, setCreatedMeeting] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!projectId && projects.length > 0) {
      setProjectId(projects[0].id);
    }
  }, [projects, projectId]);

  useEffect(() => {
    const proj = projects.find((p) => p.id === projectId);
    if (proj?.client?.email) {
      setClientEmail(proj.client.email);
    }
  }, [projectId, projects]);

  if (!user) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3) {
      setError('Please enter a meeting title (at least 3 characters).');
      return;
    }
    if (!projectId) {
      setError('Please select a project.');
      return;
    }
    setIsSubmitting(true);
    try {
      const mtg = await createMeeting({
        title: title.trim(),
        projectId,
        clientEmail: clientEmail.trim(),
        description: description.trim(),
        scheduledDate,
        scheduledTime,
      });
      setCreatedMeeting(mtg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create meeting.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const joinUrl = createdMeeting
    ? `${window.location.origin}/?meeting=${encodeURIComponent(createdMeeting.invitationToken)}`
    : '';

  const handleCopy = () => {
    if (!joinUrl) return;
    navigator.clipboard?.writeText(joinUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleShare = async () => {
    if (!joinUrl || !createdMeeting) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `OmniBridge Sync: ${createdMeeting.title}`,
          text: `Join meeting ${createdMeeting.meetingCode} (${createdMeeting.projectName})`,
          url: joinUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    handleCopy();
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-3.5">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Go back"
            className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl hover:bg-slate-100 flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-lg font-bold text-[#172033]">Create Project Meeting</h1>
            <p className="text-xs text-[#64748B]">
              Generate a secure server-validated invitation link for your client
            </p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-6">
        {createdMeeting ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-green-50 text-[#16A34A] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-mono font-semibold text-[#4F46E5] tabular-nums">
                  {createdMeeting.meetingCode} · {createdMeeting.status}
                </p>
                <h2 className="font-display text-xl font-bold text-[#172033] mt-0.5">
                  {createdMeeting.title}
                </h2>
                <p className="text-sm text-[#64748B] mt-1">
                  Invitation notification sent to {clientEmail}. Share the verified link below.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-2">
              <p className="text-xs font-medium text-[#64748B]">Secure Meeting Invitation Link</p>
              <p className="font-mono text-xs text-[#172033] break-all">{joinUrl}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[46px] px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-medium text-[#172033] flex items-center justify-center gap-2"
              >
                {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="min-h-[46px] px-4 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-sm font-medium text-[#4F46E5] flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" />
                <span>Share Invitation</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onJoinMeetingNow(createdMeeting)}
              className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#4F46E5]/20"
            >
              <Video className="w-4 h-4" />
              <span>Enter Pre-Join &amp; Start Meeting</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 space-y-4"
          >
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#EF4444]">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-[#172033] mb-1.5">Meeting Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Booking Flow & SLA Clarification"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#172033] mb-1.5">Select Project</label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#172033] mb-1.5">
                Client Email Participant
              </label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="sarah.client@omnibridge.demo"
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-[#172033] mb-1.5">Meeting Date</label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#172033] mb-1.5">Meeting Time</label>
                <input
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#172033] mb-1.5">
                Meeting Description / Agenda
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Topics and software requirements to clarify during this call..."
                className="w-full px-4 py-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm shadow-[#4F46E5]/20"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Video className="w-4 h-4" />}
              <span>{isSubmitting ? 'Generating Secure Meeting...' : 'Create & Schedule Meeting'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
