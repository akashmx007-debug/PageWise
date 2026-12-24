export default function Spinner({ size = 18 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="block shrink-0 animate-spin rounded-full border-2 border-line-strong border-t-ink"
      style={{ width: size, height: size }}
    />
  );
}
