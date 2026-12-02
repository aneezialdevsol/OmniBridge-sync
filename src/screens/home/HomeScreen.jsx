import {
  Bell,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  History,
  LogIn,
  Plus,
  Video,
} from 'lucide-react';
import { Avatar } from '../../components/Avatar.jsx';
import { BrandLogo } from '../../components/BrandLogo.jsx';
import { LoadingIndicator } from '../../components/LoadingIndicator.jsx';
import { MeetingCard } from '../../components/MeetingCard.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMeeting } from '../../context/MeetingContext.jsx';
import { getGreetingForHour } from '../../utils/formatDate.js';

export function HomeScreen({
  onCreateMeeting,
  onJoinMeeting,
  onViewProjects,
  onViewHistory,
  onOpenNotifications,
  onOpenProfile,
  onSelectMeetingToJoin,
  onOpenSummary,
  onOpenProjectDetail,
}) {
  const { user } = useAuth();
  const {
    meetings,
    dashboardStats,
    unreadNotificationCount,
    isLoadingWorkspace,
  } = useMeeting();

  if (!user) return null;
  const firstName = user.fullName.split(' ')[0] || user.fullName;
  const recentMeetings = meetings.slice(0, 4);

  return (
    <div className="pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-[#F8FAFC]/90 backdrop-blur-md border-b border-slate-200/70 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden">
              <BrandLogo size={36} />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-[#64748B] truncate">
                OmniBridge Sync · {user.role} Workspace
              </p>
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#172033] truncate">
                {getGreetingForHour()}, {firstName}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="relative min-w-[44px] min-h-[44px] rounded-xl bg-white border border-slate-200/80 hover:bg-slate-50 flex items-center justify-center text-[#172033]"
            >
              <Bell className="w-5 h-5" />
              {unreadNotificationCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EF4444] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                  {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="My Profile"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full"
            >
              <Avatar src={user.avatarUrl} name={user.fullName} size="sm" />
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-6">
        {user.isDemo && (
          <div className="px-4 py-3 rounded-2xl bg-indigo-50/80 border border-indigo-200/80 text-xs text-[#172033]">
            <strong className="font-semibold text-[#4F46E5]">Demo Workspace Mode:</strong>{' '}
            Signed in as {user.fullName} ({user.role}). Open another browser tab as the opposite role to test live WebRTC calls, speech transcription, and requirement extraction together.
          </div>
        )}

        {/* Hero Action Banner */}
        <section className="rounded-3xl bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#8B5CF6] text-white p-6 sm:p-8 shadow-sm shadow-[#4F46E5]/15">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="max-w-xl">
              <p className="text-xs font-medium text-indigo-100">
                {user.role === 'Developer' ? 'Requirement Discovery Studio' : 'Client Collaboration Portal'}
              </p>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                Better Conversations. Clearer Requirements.
              </h2>
              <p className="mt-2 text-sm sm:text-base text-indigo-100/95">
                {user.role === 'Developer'
                  ? 'Create a project meeting, share an invitation link, and turn live calls into structured FR & NFR specifications.'
                  : 'Join live project meetings, discuss requirements clearly, and review meeting summaries.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {user.role === 'Developer' ? (
                <button
                  type="button"
                  onClick={onCreateMeeting}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-white text-[#4F46E5] hover:bg-indigo-50 font-semibold text-sm inline-flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Meeting</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onJoinMeeting}
                  className="min-h-[48px] px-5 py-3 rounded-xl bg-white text-[#4F46E5] hover:bg-indigo-50 font-semibold text-sm inline-flex items-center gap-2 shadow-sm whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Join Meeting</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Dashboard Summary Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4" aria-label="Workspace metrics">
          <button
            type="button"
            onClick={onViewProjects}
            className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-indigo-200 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-[#64748B]">Total Projects</span>
              <FolderKanban className="w-4 h-4 text-[#4F46E5]" />
            </div>
            <p className="mt-2.5 font-display text-2xl sm:text-3xl font-bold text-[#172033] tabular-nums">
              {dashboardStats.totalProjects}
            </p>
          </button>

          <button
            type="button"
            onClick={onViewHistory}
            className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-indigo-200 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-[#64748B]">Total Meetings</span>
              <Video className="w-4 h-4 text-[#6366F1]" />
            </div>
            <p className="mt-2.5 font-display text-2xl sm:text-3xl font-bold text-[#172033] tabular-nums">
              {dashboardStats.totalMeetings}
            </p>
          </button>

          <button
            type="button"
            onClick={onJoinMeeting}
            className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-indigo-200 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-[#64748B]">Upcoming Meetings</span>
              <CalendarClock className="w-4 h-4 text-[#F59E0B]" />
            </div>
            <p className="mt-2.5 font-display text-2xl sm:text-3xl font-bold text-[#172033] tabular-nums">
              {dashboardStats.upcomingMeetings}
            </p>
          </button>

          <button
            type="button"
            onClick={onViewHistory}
            className="text-left bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 hover:border-indigo-200 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-medium text-[#64748B]">Completed Meetings</span>
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
            </div>
            <p className="mt-2.5 font-display text-2xl sm:text-3xl font-bold text-[#172033] tabular-nums">
              {dashboardStats.completedMeetings}
            </p>
          </button>
        </section>

        {/* Quick Actions */}
        <section>
          <h3 className="font-display text-base font-semibold text-[#172033] mb-3">Quick Actions</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {user.role === 'Developer' && (
              <button
                type="button"
                onClick={onCreateMeeting}
                className="min-h-[56px] p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#4F46E5]/40 text-left flex items-center gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-[#4F46E5] flex items-center justify-center shrink-0">
                  <Plus className="w-5 h-5" />
                </div>
                <span className="text-sm font-medium text-[#172033]">Create Meeting</span>
              </button>
            )}

            <button
              type="button"
              onClick={onJoinMeeting}
              className="min-h-[56px] p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#4F46E5]/40 text-left flex items-center gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-violet-50 text-[#8B5CF6] flex items-center justify-center shrink-0">
                <LogIn className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-[#172033]">Join Meeting</span>
            </button>

            <button
              type="button"
              onClick={onViewProjects}
              className="min-h-[56px] p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#4F46E5]/40 text-left flex items-center gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#16A34A] flex items-center justify-center shrink-0">
                <FolderKanban className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-[#172033]">View Projects</span>
            </button>

            <button
              type="button"
              onClick={onViewHistory}
              className="min-h-[56px] p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-[#4F46E5]/40 text-left flex items-center gap-3"
            >
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#172033] flex items-center justify-center shrink-0">
                <History className="w-5 h-5" />
              </div>
              <span className="text-sm font-medium text-[#172033]">Meeting History</span>
            </button>
          </div>
        </section>

        {/* Recent Meetings */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-semibold text-[#172033]">Recent Meetings</h3>
            <button
              type="button"
              onClick={onViewHistory}
              className="min-h-[44px] px-2 text-sm font-medium text-[#4F46E5] hover:text-[#4338CA]"
            >
              See All
            </button>
          </div>

          {isLoadingWorkspace && recentMeetings.length === 0 ? (
            <LoadingIndicator label="Loading meetings..." />
          ) : recentMeetings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
              <p className="font-display font-semibold text-[#172033]">No meetings scheduled yet</p>
              <p className="mt-1 text-sm text-[#64748B]">
                {user.role === 'Developer'
                  ? 'Create a meeting to generate a secure client invitation link.'
                  : 'Use an invitation link or Meeting ID to join a session.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentMeetings.map((mtg) => (
                <MeetingCard
                  key={mtg.id}
                  meeting={mtg}
                  onJoin={onSelectMeetingToJoin}
                  onOpenSummary={onOpenSummary}
                  onOpenProject={onOpenProjectDetail}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
