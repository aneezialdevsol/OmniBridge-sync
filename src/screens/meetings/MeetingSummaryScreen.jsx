import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  FileAudio,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { LoadingIndicator } from '../../components/LoadingIndicator.jsx';
import { RequirementCard } from '../../components/RequirementCard.jsx';
import { TranscriptSegment } from '../../components/TranscriptSegment.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { meetingService } from '../../services/meetingService.js';
import { requirementService } from '../../services/requirementService.js';

export function MeetingSummaryScreen({ meetingId, onBack, onOpenProject }) {
  const { user } = useAuth();
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingSummary, setEditingSummary] = useState(false);
  const [draftSummaryText, setDraftSummaryText] = useState('');
  const [savingSummary, setSavingSummary] = useState(false);

  const loadBundle = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await meetingService.getSummaryBundle(meetingId);
      setBundle(data);
      setDraftSummaryText(data.summary?.summaryText || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load meeting summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBundle();
  }, [meetingId]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const sum = await meetingService.generateSummary(meetingId);
      setBundle((prev) => (prev ? { ...prev, summary: sum } : prev));
      setDraftSummaryText(sum.summaryText);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Summary generation failed.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveSummary = async () => {
    if (!draftSummaryText.trim()) return;
    setSavingSummary(true);
    try {
      const updated = await meetingService.updateSummary(meetingId, {
        summaryText: draftSummaryText.trim(),
      });
      setBundle((prev) => (prev ? { ...prev, summary: updated } : prev));
      setEditingSummary(false);
    } finally {
      setSavingSummary(false);
    }
  };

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

  if (loading) return <LoadingIndicator label="Loading meeting summary..." />;
  if (!bundle) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-[#EF4444]">{error || 'Meeting summary unavailable.'}</p>
        <button type="button" onClick={onBack} className="mt-4 text-sm text-[#4F46E5] font-medium">
          Back
        </button>
      </div>
    );
  }

  const { meeting, summary, requirements, transcriptSegments } = bundle;
  const confirmed = requirements.filter((r) => r.approvalStatus === 'Confirmed');
  const unresolved = requirements.filter((r) => r.approvalStatus !== 'Confirmed');
  const isDeveloper = user?.role === 'Developer';

  return (
    <div className="min-h-full bg-[#F8FAFC] pb-24 lg:pb-10">
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="min-w-[44px] min-h-[44px] -ml-1 rounded-xl hover:bg-slate-100 flex items-center justify-center"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-mono text-[#4F46E5] truncate">
                {meeting.meetingCode} · {meeting.projectName}
              </p>
              <h1 className="font-display text-lg font-bold text-[#172033] truncate">
                {meeting.title}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenProject(meeting.projectId)}
            className="min-h-[40px] px-4 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Project Tracking
          </button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2 text-sm text-[#EF4444]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Executive Summary Card */}
        <section className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#172033]">
              Meeting Summary
            </h2>
            <div className="flex items-center gap-2">
              {isDeveloper && summary && !editingSummary && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftSummaryText(summary.summaryText);
                    setEditingSummary(true);
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Summary</span>
                </button>
              )}
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerate}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#4F46E5] text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{summary ? 'Regenerate AI Summary' : 'Generate AI Summary'}</span>
              </button>
            </div>
          </div>

          {editingSummary ? (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={draftSummaryText}
                onChange={(e) => setDraftSummaryText(e.target.value)}
                className="w-full px-4 py-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={savingSummary}
                  onClick={handleSaveSummary}
                  className="px-4 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-medium"
                >
                  Save Changes
                </button>
                <button
                  type="button"
                  onClick={() => setEditingSummary(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-medium"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : summary ? (
            <div className="space-y-4">
              <p className="text-sm text-[#172033] leading-relaxed">{summary.summaryText}</p>
              {summary.keyDecisions?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#172033] mb-1.5">Key Decisions</p>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-[#64748B]">
                    {summary.keyDecisions.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
              {summary.openActionItems?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-[#172033] mb-1.5">Open Action Items</p>
                  <ul className="list-disc pl-5 space-y-1 text-sm text-[#64748B]">
                    {summary.openActionItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-[#64748B]">
              No summary generated yet. Click Generate AI Summary to synthesize one from the transcript.
            </p>
          )}
        </section>

        {/* Confirmed vs Unresolved Requirements */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-3">
            <h3 className="font-display text-base font-semibold text-[#172033] inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
              <span>Confirmed Requirements ({confirmed.length})</span>
            </h3>
            {confirmed.length === 0 ? (
              <p className="bg-white rounded-2xl border border-slate-200/80 p-5 text-sm text-[#64748B]">
                No requirements confirmed yet.
              </p>
            ) : (
              confirmed.map((req) => (
                <RequirementCard
                  key={req.requirementId}
                  requirement={req}
                  canReview={isDeveloper}
                  onUpdate={handleUpdateRequirement}
                />
              ))
            )}
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-base font-semibold text-[#172033]">
              Unresolved / Pending Review ({unresolved.length})
            </h3>
            {unresolved.length === 0 ? (
              <p className="bg-white rounded-2xl border border-slate-200/80 p-5 text-sm text-[#64748B]">
                All extracted requirements have been confirmed.
              </p>
            ) : (
              unresolved.map((req) => (
                <RequirementCard
                  key={req.requirementId}
                  requirement={req}
                  canReview={isDeveloper}
                  onUpdate={handleUpdateRequirement}
                />
              ))
            )}
          </div>
        </section>

        {/* Authorized Recordings */}
        {meeting.recordings && meeting.recordings.length > 0 && (
          <section className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-3">
            <h3 className="font-display text-base font-semibold text-[#172033] inline-flex items-center gap-2">
              <FileAudio className="w-4 h-4 text-[#4F46E5]" />
              <span>Saved Recordings ({meeting.recordings.length})</span>
            </h3>
            <div className="space-y-3">
              {meeting.recordings.map((rec) => (
                <div key={rec.id} className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                  <p className="text-xs text-[#64748B]">
                    {rec.fileName} · Consent by {rec.consentGrantedBy}
                  </p>
                  <audio controls src={`/api/recordings/${rec.id}`} className="w-full" />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Transcript Archive */}
        <section className="space-y-3">
          <h3 className="font-display text-base font-semibold text-[#172033]">
            Meeting Transcript ({transcriptSegments.length} segments)
          </h3>
          {transcriptSegments.length === 0 ? (
            <p className="bg-white rounded-2xl border border-slate-200/80 p-5 text-sm text-[#64748B]">
              No transcript recorded for this meeting.
            </p>
          ) : (
            <div className="space-y-2.5">
              {transcriptSegments.map((seg) => (
                <TranscriptSegment key={seg.segmentId} segment={seg} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
