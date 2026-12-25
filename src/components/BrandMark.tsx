export function BrandMark({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="6" fill="#1D2026" stroke="#2A2E36" strokeWidth="1" />
      <path d="M8 7.5V20.5" stroke="#F5F5F5" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M19.5 7.5L11.5 14L19.5 20.5" stroke="#8B7CFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
