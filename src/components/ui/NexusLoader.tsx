export function NexusLoader({ label = "Menyiapkan Nexus" }: { label?: string }) {
  return (
    <div className="loader" role="status">
      <div className="loader-core" aria-hidden="true">
        <span className="drop" />
        <span className="drop" />
        <span className="drop" />
      </div>
      <span className="shimmer">{label}</span>
    </div>
  );
}
