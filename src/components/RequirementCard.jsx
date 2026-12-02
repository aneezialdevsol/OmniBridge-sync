import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  FileSearch,
  HelpCircle,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';

const STATUS_STYLE = {
  Confirmed: 'text-[#16A34A]',
  'Needs Clarification': 'text-[#D97706]',
  'Under Review': 'text-[#4F46E5]',
  Rejected: 'text-[#EF4444]',
  New: 'text-[#6366F1]',
};

export function RequirementCard({
  requirement,
  canReview = false,
  onUpdate,
  onJumpToSegment,
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftText, setDraftText] = useState(requirement.requirementText);
  const [saving, setSaving] = useState(false);

  const handleSaveText = async () => {
    if (!draftText.trim()) return;
    setSaving(true);
    try {
      await onUpdate?.(requirement.requirementId, { requirementText: draftText.trim() });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (approvalStatus) => {
    setSaving(true);
    try {
      await onUpdate?.(requirement.requirementId, { approvalStatus });
    } finally {
      setSaving(false);
    }
  };

  const isAmbiguous = requirement.ambiguityStatus === 'Ambiguous';
  const statusColor = STATUS_STYLE[requirement.approvalStatus] || 'text-[#64748B]';

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-[#64748B]">
          <span className="font-mono font-semibold text-[#172033] tabular-nums">
            {requirement.code}
          </span>
          <span aria-hidden="true">·</span>
          <span>{requirement.requirementType} Requirement</span>
          <span aria-hidden="true">·</span>
          <span className={`font-semibold ${statusColor}`}>{requirement.approvalStatus}</span>
        </div>

        {canReview && !isEditing && (
          <button
            type="button"
            onClick={() => {
              setDraftText(requirement.requirementText);
              setIsEditing(true);
            }}
            className="text-xs font-medium text-[#64748B] hover:text-[#172033] inline-flex items-center gap-1"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-2">
          <textarea
            rows={2}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/25"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveText}
              className="px-3.5 py-1.5 rounded-lg bg-[#4F46E5] text-white text-xs font-medium"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 text-[#172033] text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#172033] leading-relaxed font-medium">
          {requirement.requirementText}
        </p>
      )}

      {isAmbiguous && requirement.ambiguityIssue && (
        <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900 space-y-1">
          <p className="font-semibold inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-[#F59E0B] shrink-0" />
            <span>Ambiguity: {requirement.ambiguityIssue}</span>
          </p>
          {requirement.missingInformation && (
            <p className="text-amber-800">Missing: {requirement.missingInformation}</p>
          )}
        </div>
      )}

      {/* Source Link */}
      {requirement.sourceTranscriptSegmentIds && requirement.sourceTranscriptSegmentIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {requirement.sourceTranscriptSegmentIds.map((segId) => (
            <button
              key={segId}
              type="button"
              onClick={() => onJumpToSegment?.(segId)}
              className="text-xs text-[#4F46E5] hover:underline inline-flex items-center gap-1"
            >
              <FileSearch className="w-3.5 h-3.5" />
              <span>View source ({segId})</span>
            </button>
          ))}
        </div>
      )}

      {/* Developer Review Actions */}
      {canReview && (
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleStatusChange('Confirmed')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              requirement.approvalStatus === 'Confirmed'
                ? 'bg-[#16A34A] text-white'
                : 'bg-green-50 text-[#16A34A] hover:bg-green-100'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Approve</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleStatusChange('Needs Clarification')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              requirement.approvalStatus === 'Needs Clarification'
                ? 'bg-[#F59E0B] text-white'
                : 'bg-amber-50 text-[#D97706] hover:bg-amber-100'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Clarify</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleStatusChange('Rejected')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              requirement.approvalStatus === 'Rejected'
                ? 'bg-[#EF4444] text-white'
                : 'bg-red-50 text-[#EF4444] hover:bg-red-100'
            }`}
          >
            <XCircle className="w-3.5 h-3.5" />
            <span>Reject</span>
          </button>
        </div>
      )}
    </div>
  );
}
