import { useState } from 'react';

const SIZE_CLASSES = {
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

const FALLBACK_TONES = [
  'bg-indigo-100 text-[#4F46E5]',
  'bg-violet-100 text-[#7C3AED]',
  'bg-sky-100 text-sky-700',
  'bg-slate-200 text-[#172033]',
];

function getInitials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getTone(name) {
  let hash = 0;
  for (let i = 0; i < (name || '').length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % FALLBACK_TONES.length;
  }
  return FALLBACK_TONES[Math.abs(hash) % FALLBACK_TONES.length];
}

export function Avatar({ src, name, size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(src) && !imgFailed;

  return (
    <div className="relative inline-flex shrink-0">
      {showImage ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${SIZE_CLASSES[size] || SIZE_CLASSES.md} rounded-full object-cover bg-slate-100 border border-slate-200/80`}
        />
      ) : (
        <div
          className={`${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${getTone(name)} rounded-full flex items-center justify-center font-display font-semibold select-none border border-slate-200/60`}
          aria-label={name}
        >
          {getInitials(name)}
        </div>
      )}
    </div>
  );
}
