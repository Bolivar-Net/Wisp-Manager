export function SignalMark({
  className = "",
  nombre,
}: {
  className?: string;
  nombre?: string | null;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span className="signal-bars text-signal">
        <span></span>
        <span></span>
        <span></span>
        <span></span>
      </span>
      <span className="font-display font-semibold tracking-tight text-ink-900">
        {nombre?.trim() || "Nodo"}
      </span>
    </span>
  );
}
