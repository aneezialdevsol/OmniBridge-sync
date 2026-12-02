export function BrandLogo({ size = 40, variant = 'default' }) {
  const bgClass =
    variant === 'light'
      ? 'bg-white/15 border border-white/25 text-white'
      : 'bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#8B5CF6] text-white shadow-sm shadow-[#4F46E5]/25';

  return (
    <div
      className={`inline-flex items-center justify-center rounded-2xl shrink-0 ${bgClass}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={Math.round(size * 0.64)}
        height={Math.round(size * 0.64)}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M11.5 23.5C7.91015 23.5 5 20.5899 5 17C5 13.4101 7.91015 10.5 11.5 10.5C15.5 10.5 17.8 14.2 19.6 17C21.4 19.8 23.5 23.5 27.5 23.5C30.5376 23.5 33 21.0376 33 18C33 14.9624 30.5376 12.5 27.5 12.5C23.7 12.5 21.4 15.8 19.6 18.6"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11.5 10.5C14.8 10.5 16.9 13.1 18.5 15.6"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="11.5" cy="17" r="2.1" fill="currentColor" />
        <circle cx="27.5" cy="18" r="2.1" fill="currentColor" />
      </svg>
    </div>
  );
}
