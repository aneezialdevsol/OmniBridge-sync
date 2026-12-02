import { Calendar, Copy, Check, Video, Users } from 'lucide-react';
import { useState } from 'react';
import { formatMeetingDate } from '../utils/formatDate.js';

export function MeetingCard({ meeting, onJoin, onOpenSummary, onOpenProject }) {
  const [copied, setCopied] = useState(false);
  const isCompleted = meeting.status === 'Completed';
  const participantNames = (meeting.participants || []).map((p) => p.fullName).join(', ');

  const handleCopyLink = (e) => {
    e.stopPropagation();
    const joinUrl = `${window.location.origin}/?meeting=${encodeURIComponent(meeting.invitationToken)}`;
    navigator.clipboard?.writeText(joinUrl).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  const statusTone =
    meeting.status === 'Live'
      ? 'text-[#16A34A]'
      : meeting.status === 'Completed'
        ? 'text-[#64748B]'
        : 'text-[#4F46E5]';

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-indigo-200 transition-colors">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
          <span className="font-mono font-medium text-[#172033] tabular-nums">
            {meeting.meetingCode}
          </span>
          <span aria-hidden="true">·</span>
          <span className={`font-semibold ${statusTone}`}>{meeting.status}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => onOpenProject?.(meeting.projectId)}
            className="text-[#4F46E5] hover:underline truncate"
          >
            {meeting.projectName}
          </button>
        </div>

        <h3 className="font-display font-semibold text-base text-[#172033] truncate">
          {meeting.title}
        </h3>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="w-3.5 h-3.5" />
            <span>{formatMeetingDate(meeting.scheduledDate, meeting.scheduledTime)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 truncate">
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{participantNames || meeting.hostName}</span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {!isCompleted && (
          <button
            type="button"
            onClick={handleCopyLink}
            aria-label="Copy invitation link"
            className="min-h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-xs font-medium text-[#172033] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
        )}

        {isCompleted ? (
          <button
            type="button"
            onClick={() => onOpenSummary?.(meeting.id)}
            className="min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <span>View Summary</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onJoin?.(meeting)}
            className="min-h-[44px] px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-sm shadow-[#4F46E5]/20"
          >
            <Video className="w-3.5 h-3.5" />
            <span>{meeting.status === 'Live' ? 'Rejoin Call' : 'Join Meeting'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
