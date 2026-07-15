export function SweepMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="64" height="64" rx="14" fill="#1F6B3A" />
      <path
        d="M18 42c6 2 10 1 14-3l16-16-6-6-16 16c-4 4-5 8-3 14z"
        fill="#C6E53A"
      />
      <path
        d="M42 20l6 6 4-4-6-6-4 4z"
        fill="#EEF3EC"
      />
      <path
        d="M14 48h22"
        stroke="#C6E53A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M16 52h10M28 52h6"
        stroke="#EEF3EC"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.7"
      />
    </svg>
  );
}
