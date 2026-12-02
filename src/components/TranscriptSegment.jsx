import { Copy, Check } from 'lucide-react';
import { useState } from 'react';

export function TranscriptSegment({ segment, highlighted = false }) {
  const [copied, setCopied] = useState(false);
  const isClient = segment.speakerRole === 'Client';

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(`${segment.startTimestamp} — ${segment.speakerRole} (${segment.speakerName}): ${segment.transcriptText}`)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      })
      .catch(() => {});
  };

  return (
    <div
      id={`segment-${segment.segmentId}`}
      className={`p-3.5 rounded-2xl border transition-colors ${
        highlighted
          ? 'bg-indigo-50 border-[#4F46E5]'
          : 'bg-white border-slate-200/80 hover:border-slate-300'
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono tabular-nums text-[#172033]">{segment.startTimestamp}</span>
          <span aria-hidden="true">—</span>
          <span className={`font-semibold ${isClient ? 'text-[#4F46E5]' : 'text-[#7C3AED]'}`}>
            {segment.speakerRole}
          </span>
          <span className="truncate">({segment.speakerName})</span>
          <span aria-hidden="true">·</span>
          <span className="capitalize">{segment.transcriptionStatus || 'finalized'}</span>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy transcript segment"
          className="p-1.5 rounded-lg hover:bg-slate-100 text-[#64748B] hover:text-[#172033] shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      <p className="mt-1.5 text-sm text-[#172033] leading-relaxed">
        &ldquo;{segment.transcriptText}&rdquo;
      </p>
    </div>
  );
}
