const MetricGrid = ({ metrics = [] }) => (
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {metrics.map(({ label, value, hint, accent = 'text-brand-600' }) => (
      <div key={label} className="card p-4">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
        <p className={`mt-2 text-2xl font-semibold ${accent}`}>{value}</p>
        {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
      </div>
    ))}
  </div>
);

export default MetricGrid;
