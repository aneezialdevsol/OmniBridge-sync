import { History, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { LoadingIndicator } from '../../components/LoadingIndicator.jsx';
import { MeetingCard } from '../../components/MeetingCard.jsx';
import { useMeeting } from '../../context/MeetingContext.jsx';

export function MeetingHistoryScreen({
  onJoinMeeting,
  onOpenSummary,
  onOpenProject,
}) {
  const { meetings, isLoadingWorkspace } = useMeeting();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meetings.filter((m) => {
      if (filter === 'upcoming' && m.status === 'Completed') return false;
      if (filter === 'completed' && m.status !== 'Completed') return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.projectName.toLowerCase().includes(q) ||
        m.meetingCode.toLowerCase().includes(q)
      );
    });
  }, [meetings, filter, search]);

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-5xl mx-auto space-y-3">
          <div>
            <h1 className="font-display text-xl font-bold text-[#172033]">Meeting History</h1>
            <p className="text-xs text-[#64748B]">
              Access live sessions, transcripts, approved requirements, recordings, and summaries
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by meeting title, code, or project..."
                className="w-full min-h-[42px] pl-10 pr-4 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl sm:w-72" role="tablist">
              {[
                { id: 'all', label: 'All' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'completed', label: 'Completed' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === t.id}
                  onClick={() => setFilter(t.id)}
                  className={`min-h-[34px] rounded-lg text-xs font-medium ${
                    filter === t.id ? 'bg-white text-[#172033] shadow-sm' : 'text-[#64748B]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-3">
        {isLoadingWorkspace && meetings.length === 0 ? (
          <LoadingIndicator label="Loading meeting history..." />
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-10 text-center">
            <History className="w-9 h-9 text-slate-400 mx-auto mb-3" />
            <h2 className="font-display text-base font-semibold text-[#172033]">No meetings found</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              Meetings you create or join will appear here with full transcript and requirement access.
            </p>
          </div>
        ) : (
          filtered.map((mtg) => (
            <div key={mtg.id} className="space-y-1">
              <MeetingCard
                meeting={mtg}
                onJoin={onJoinMeeting}
                onOpenSummary={onOpenSummary}
                onOpenProject={onOpenProject}
              />
              <div className="px-4 flex flex-wrap items-center gap-3 text-[11px] text-[#64748B] tabular-nums">
                <span>Transcript: {mtg.transcriptCount} segments</span>
                <span aria-hidden="true">·</span>
                <span>Requirements: {mtg.requirementCount}</span>
                <span aria-hidden="true">·</span>
                <span>Recording: {mtg.hasRecording ? 'Stored' : 'None'}</span>
                <span aria-hidden="true">·</span>
                <span>Summary: {mtg.hasSummary ? 'Available' : 'Pending'}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
