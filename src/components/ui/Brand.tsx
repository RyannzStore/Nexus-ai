export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <span className="drop" aria-hidden="true" />
      {compact ? <span className="sr-only">Nexus AI</span> : <span className="brand-text">Nexus AI</span>}
    </span>
  );
}
