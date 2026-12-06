export function Metric({
  label, value, unit, className = 'metric-item', accent,
}: { label: string; value: number; unit: string; className?: string; accent?: boolean }) {
  return (
    <div className={className}>
      <div className="metric-num tabular-num" style={accent ? { color: 'var(--accent)' } : undefined}>
        {value}
        <span className="metric-unit">{unit}</span>
      </div>
      <div className="metric-label">{label}</div>
    </div>
  );
}
