export function SweepMark({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <rect width="64" height="64" fill="#6E54FF" />
      <path
        d="M18 42c6 2 10 1 14-3l16-16-6-6-16 16c-4 4-5 8-3 14z"
        fill="#FFFFFF"
      />
      <path d="M42 20l6 6 4-4-6-6-4 4z" fill="#0A0A0A" />
      <path
        d="M14 48h22"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="square"
      />
      <path
        d="M16 52h10M28 52h6"
        stroke="#0A0A0A"
        strokeWidth="2"
        strokeLinecap="square"
        opacity="0.5"
      />
    </svg>
  );
}
