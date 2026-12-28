export function BrandMark({
  inverted = false,
  compact = false,
}: {
  inverted?: boolean;
  compact?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 28 : 30}
        height={compact ? 28 : 30}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="32"
          height="32"
          rx="7"
          fill={inverted ? '#FFFFFF' : '#17181C'}
        />
        <path
          d="M9 22L16 8.5L23 22H18.8L16 16.2L13.2 22H9Z"
          fill={inverted ? '#17181C' : '#FFFFFF'}
        />
        <rect x="13.75" y="21.5" width="4.5" height="2.75" rx="0.75" fill="#C82828" />
      </svg>
      {!compact && (
        <span
          className={`font-display text-[17px] font-bold tracking-tight whitespace-nowrap ${
            inverted ? 'text-white' : 'text-[#17181C]'
          }`}
        >
          BiznesPilot <span className={inverted ? 'text-[#E4E6EA]' : 'text-[#646872]'}>AI</span>
        </span>
      )}
    </div>
  );
}
