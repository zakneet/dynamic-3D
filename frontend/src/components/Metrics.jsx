import { Target, Move, Activity, Timer } from 'lucide-react';

export function Metrics({ results }) {
  if (!results) return null;

  const m = results.metrics;
  const isConverged = results.converged_at > 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard 
        title="Status"
        value={isConverged ? `Converged (Iter ${results.converged_at})` : 'Did not converge'}
        icon={<Activity />}
        color={isConverged ? 'text-success' : 'text-warning'}
        bg="bg-success/10"
      />
      <MetricCard 
        title="Fitness"
        value={m.final_fitness.toFixed(4)}
        subtitle="Higher is better (max 1.0)"
        icon={<Target />}
        color="text-primary"
        bg="bg-primary/10"
      />
      <MetricCard 
        title="RMSE"
        value={m.final_rmse.toFixed(6)}
        subtitle="Lower is better"
        icon={<Move />}
        color="text-purple-400"
        bg="bg-purple-500/10"
      />
      <MetricCard 
        title="Errors"
        value={`Rot: ${m.rotation_error.toFixed(2)}°`}
        subtitle={`Trans: ${m.translation_error.toFixed(3)}`}
        icon={<Timer />}
        color={m.rotation_error < 1.0 ? 'text-success' : 'text-danger'}
        bg="bg-danger/10"
      />
    </div>
  );
}

function MetricCard({ title, value, subtitle, icon, color, bg }) {
  return (
    <div className="bg-surface border border-border rounded-xl p-4 flex items-start gap-4 shadow-sm hover:border-slate-600 transition-colors">
      <div className={`p-3 rounded-lg ${bg} ${color} shrink-0`}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium text-slate-400 mb-1">{title}</p>
        <p className={`text-xl font-bold tracking-tight text-slate-100 ${color === 'text-success' || color === 'text-warning' ? color : ''}`}>
          {value}
        </p>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
