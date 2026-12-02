import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  FileText,
  Sparkles,
  Video,
} from 'lucide-react';
import { useMeeting } from '../../context/MeetingContext.jsx';
import { formatRelativeTime } from '../../utils/formatDate.js';

function getIcon(type) {
  switch (type) {
    case 'meeting_invitation':
      return { Icon: Video, bg: 'bg-indigo-50 text-[#4F46E5]' };
    case 'requirement_identified':
      return { Icon: Sparkles, bg: 'bg-violet-50 text-[#8B5CF6]' };
    case 'requirement_clarification':
      return { Icon: AlertTriangle, bg: 'bg-amber-50 text-[#F59E0B]' };
    case 'summary_generated':
      return { Icon: FileText, bg: 'bg-emerald-50 text-[#16A34A]' };
    default:
      return { Icon: Bell, bg: 'bg-indigo-50 text-[#4F46E5]' };
  }
}

export function NotificationsScreen({ onOpenMeeting, onOpenSummary }) {
  const {
    notifications,
    meetings,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useMeeting();

  const handleTap = async (item) => {
    if (!item.isRead) {
      await markNotificationRead(item.id).catch(() => {});
    }
    if (item.meetingId) {
      const mtg = meetings.find((m) => m.id === item.meetingId);
      if (mtg && mtg.status === 'Completed') {
        onOpenSummary?.(mtg.id);
      } else if (mtg) {
        onOpenMeeting?.(mtg);
      }
    }
  };

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-[#172033]">Notifications</h1>
            <p className="text-xs text-[#64748B] tabular-nums">
              {unreadNotificationCount > 0
                ? `${unreadNotificationCount} unread notification${unreadNotificationCount === 1 ? '' : 's'}`
                : 'All caught up'}
            </p>
          </div>

          {unreadNotificationCount > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead().catch(() => {})}
              className="min-h-[44px] px-3.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark all read</span>
            </button>
          )}
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
        {notifications.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center">
            <BellOff className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <h2 className="font-display text-lg font-semibold text-[#172033]">No notifications yet</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Meeting invitations, extracted requirements, and summaries appear here.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
            {notifications.map((item) => {
              const { Icon, bg } = getIcon(item.type);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTap(item)}
                  className={`w-full px-4 sm:px-5 py-4 flex items-start gap-3.5 text-left transition-colors ${
                    item.isRead ? 'bg-white hover:bg-slate-50' : 'bg-indigo-50/45 hover:bg-indigo-50/75'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${bg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-sm truncate ${item.isRead ? 'font-medium' : 'font-semibold'} text-[#172033]`}>
                        {item.title}
                      </p>
                      <span className="text-xs text-[#64748B] tabular-nums shrink-0">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-[#64748B] line-clamp-2">{item.description}</p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
