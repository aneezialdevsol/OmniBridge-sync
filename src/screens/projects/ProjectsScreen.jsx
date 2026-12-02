import {
  ArrowLeft,
  CheckCircle2,
  FolderKanban,
  HelpCircle,
  Loader2,
  Plus,
  Video,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { LoadingIndicator } from '../../components/LoadingIndicator.jsx';
import { MeetingCard } from '../../components/MeetingCard.jsx';
import { RequirementCard } from '../../components/RequirementCard.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useMeeting } from '../../context/MeetingContext.jsx';
import { meetingService } from '../../services/meetingService.js';
import { requirementService } from '../../services/requirementService.js';

export function ProjectsScreen({
  selectedProjectId,
  onSelectProject,
  onBackToList,
  onCreateMeetingForProject,
  onJoinMeeting,
  onOpenSummary,
}) {
  const { user } = useAuth();
  const { projects, createProject, isLoadingWorkspace } = useMeeting();
  const [showCreateModal, setShowCreateModal] = useState(false);

  if (!user) return null;

  if (selectedProjectId) {
    return (
      <ProjectDetailView
        projectId={selectedProjectId}
        onBack={onBackToList}
        onCreateMeeting={() => onCreateMeetingForProject(selectedProjectId)}
        onJoinMeeting={onJoinMeeting}
        onOpenSummary={onOpenSummary}
      />
    );
  }

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-bold text-[#172033]">Projects &amp; Tracking</h1>
            <p className="text-xs text-[#64748B]">
              Authorized software initiatives and requirement progress
            </p>
          </div>

          {user.role === 'Developer' && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="min-h-[44px] px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          )}
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        {isLoadingWorkspace && projects.length === 0 ? (
          <LoadingIndicator label="Loading projects..." />
        ) : projects.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-10 text-center">
            <FolderKanban className="w-10 h-10 text-[#4F46E5] mx-auto mb-3" />
            <h2 className="font-display text-lg font-semibold text-[#172033]">No projects yet</h2>
            <p className="mt-1 text-sm text-[#64748B]">
              {user.role === 'Developer'
                ? 'Create a project and assign a client participant to begin hosting meetings.'
                : 'Projects shared with you by your developer will appear here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((proj) => {
              const total = proj.requirementStats?.total || 0;
              const confirmed = proj.requirementStats?.confirmed || 0;
              const progressPct = total > 0 ? Math.round((confirmed / total) * 100) : 0;

              return (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => onSelectProject(proj.id)}
                  className="text-left bg-white rounded-2xl border border-slate-200/80 p-5 hover:border-indigo-300 transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#4F46E5]">{proj.status}</span>
                      <span className="tabular-nums">{proj.meetingCount} meetings</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-lg font-bold text-[#172033]">
                      {proj.name}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#64748B] line-clamp-2">{proj.description}</p>
                    <p className="mt-3 text-xs text-[#64748B]">
                      Client: <span className="text-[#172033] font-medium">{proj.client?.fullName || 'Assigned'}</span>
                      {' · '}
                      Dev: <span className="text-[#172033] font-medium">{proj.developer?.fullName || 'Lead'}</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#64748B]">Requirement Confirmation</span>
                      <span className="font-mono font-semibold text-[#172033] tabular-nums">
                        {confirmed}/{total} ({progressPct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#4F46E5] transition-all"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateProjectModal
          onClose={() => setShowCreateModal(false)}
          onCreate={async (payload) => {
            await createProject(payload);
            setShowCreateModal(false);
          }}
        />
      )}
    </div>
  );
}

function ProjectDetailView({
  projectId,
  onBack,
  onCreateMeeting,
  onJoinMeeting,
  onOpenSummary,
}) {
  const { user } = useAuth();
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await meetingService.getProjectDetail(projectId);
      setBundle(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load project.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [projectId]);

  const handleUpdateRequirement = async (reqId, updates) => {
    const updated = await requirementService.updateRequirement(reqId, updates);
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            requirements: prev.requirements.map((r) =>
              r.requirementId === reqId ? updated : r,
            ),
          }
        : prev,
    );
  };

  if (loading) return <LoadingIndicator label="Loading project tracking..." />;
  if (error || !bundle) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-[#EF4444]">{error || 'Project unavailable.'}</p>
        <button type="button" onClick={onBack} className="mt-4 text-sm font-medium text-[#4F46E5]">
          Go Back
        </button>
      </div>
    );
  }

  const { project, meetings, requirements } = bundle;
  const total = requirements.length;
  const confirmed = requirements.filter((r) => r.approvalStatus === 'Confirmed').length;
  const clarify = requirements.filter((r) => r.approvalStatus === 'Needs Clarification').length;
  const underReview = requirements.filter(
    (r) => r.approvalStatus === 'Under Review' || r.approvalStatus === 'New',
  ).length;
  const progressPct = total > 0 ? Math.round((confirmed / total) * 100) : 0;

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to projects"
              className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl hover:bg-slate-100 flex items-center justify-center"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-[#172033] truncate">
                {project.name}
              </h1>
              <p className="text-xs text-[#64748B] truncate">
                Client: {project.client?.fullName} · Dev: {project.developer?.fullName}
              </p>
            </div>
          </div>

          {user?.role === 'Developer' && (
            <button
              type="button"
              onClick={onCreateMeeting}
              className="min-h-[42px] px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Video className="w-4 h-4" />
              <span>Schedule Meeting</span>
            </button>
          )}
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <section className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#172033]">
              Project Tracking Overview
            </h2>
            <span className="text-xs font-semibold text-[#4F46E5]">{project.status}</span>
          </div>
          <p className="text-sm text-[#64748B]">{project.description}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200/70">
              <p className="text-xs text-[#64748B]">Total Requirements</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#172033] tabular-nums">{total}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-green-50/70 border border-green-200/70">
              <p className="text-xs text-[#16A34A] inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-[#172033] tabular-nums">{confirmed}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/70">
              <p className="text-xs text-[#D97706] inline-flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5" /> Needs Clarification
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-[#172033] tabular-nums">{clarify}</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/70">
              <p className="text-xs text-[#4F46E5]">Under Review / New</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#172033] tabular-nums">{underReview}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[#64748B]">
              <span>Specification Completion</span>
              <span className="font-mono font-semibold text-[#172033] tabular-nums">{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-[#4F46E5]" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-[#172033]">
            Project Meetings ({meetings.length})
          </h2>
          {meetings.length === 0 ? (
            <p className="text-sm text-[#64748B] bg-white rounded-2xl border border-slate-200/80 p-5">
              No meetings recorded for this project yet.
            </p>
          ) : (
            <div className="space-y-3">
              {meetings.map((m) => (
                <MeetingCard
                  key={m.id}
                  meeting={m}
                  onJoin={onJoinMeeting}
                  onOpenSummary={onOpenSummary}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-display text-base font-semibold text-[#172033]">
            Related Software Requirements ({requirements.length})
          </h2>
          {requirements.length === 0 ? (
            <p className="text-sm text-[#64748B] bg-white rounded-2xl border border-slate-200/80 p-5">
              Requirements identified during live meetings will appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {requirements.map((req) => (
                <RequirementCard
                  key={req.requirementId}
                  requirement={req}
                  canReview={user?.role === 'Developer'}
                  onUpdate={handleUpdateRequirement}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function CreateProjectModal({ onClose, onCreate }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [clientEmail, setClientEmail] = useState('sarah.client@omnibridge.demo');
  const [clients, setClients] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    meetingService
      .getClients()
      .then((list) => setClients(list || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 3) {
      setError('Project name must be at least 3 characters.');
      return;
    }
    setSaving(true);
    try {
      await onCreate({ name, description, clientEmail });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-display text-lg font-bold text-[#172033]">Create New Project</h2>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#EF4444]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1">Project Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. E-Commerce Order Portal"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1">Client Participant</label>
            {clients.length > 0 ? (
              <select
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.email}>
                    {c.fullName} ({c.email})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@company.com"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Project goals and scope..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-slate-100 text-sm font-medium text-[#172033]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 rounded-xl bg-[#4F46E5] text-white text-sm font-medium inline-flex items-center gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Create Project</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
