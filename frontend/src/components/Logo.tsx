/** A page with one marked line. */
export default function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg aria-hidden="true" className="shrink-0" width={size} height={size} viewBox="0 0 32 32">
      <path
        className="fill-ink"
        d="M9 5h9.5L25 11.5V25a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z"
      />
      <path className="fill-panel" opacity=".45" d="M18.5 5v4.5a2 2 0 0 0 2 2H25z" />
      <path
        className="stroke-panel"
        d="M10.5 12.5h5M10.5 23h8"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect className="fill-marker" x="9.5" y="15.4" width="13" height="4.6" rx="1.2" />
    </svg>
  );
}
