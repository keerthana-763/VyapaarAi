interface BrandMarkProps {
  lightText?: boolean;
}

export function BrandMark({ lightText = false }: BrandMarkProps) {
  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="32" height="32" rx="8" fill={lightText ? '#0D9488' : '#0F2342'} />
        <path
          d="M8.5 11.5L13.5 21.5L18.5 11.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M17.5 21.5L21 13.5L24.5 21.5"
          stroke={lightText ? '#FFFFFF' : '#2DD4BF'}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18.7 19H23.3"
          stroke={lightText ? '#FFFFFF' : '#2DD4BF'}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 ${
          lightText ? 'text-white' : 'text-slate-900'
        }`}
      >
        VyapaarAI
      </span>
    </div>
  );
}
