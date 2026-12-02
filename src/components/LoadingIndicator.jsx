import { Loader2 } from 'lucide-react';

export function LoadingIndicator({ label = 'Loading...' }) {
  return (
    <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-sm text-[#64748B]">
      <Loader2 className="w-6 h-6 animate-spin text-[#4F46E5]" />
      <span>{label}</span>
    </div>
  );
}
