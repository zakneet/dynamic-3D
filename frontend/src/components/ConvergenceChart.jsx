import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export function ConvergenceChart({ history }) {
  if (!history || !history.error || history.error.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center text-slate-500 min-h-[300px]">
        <svg className="w-12 h-12 mb-3 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
        <p>Run ICP to see convergence metrics</p>
      </div>
    );
  }

  const data = history.error.map((err, i) => ({
    iteration: i + 1,
    error: err,
    fitness: history.fitness[i],
    rmse: history.rmse[i],
    inliers: history.inlier_ratio[i] * 100
  }));

  const ChartWrapper = ({ title, dataKey, color, domain }) => (
    <div className="bg-background/50 border border-border/50 rounded-lg p-3 flex flex-col h-[180px]">
      <h4 className="text-xs font-semibold text-slate-400 mb-2">{title}</h4>
      <div className="flex-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
            <XAxis dataKey="iteration" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
            <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} domain={domain} />
            <Tooltip 
              contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155', borderRadius: '6px', fontSize: '12px' }}
              itemStyle={{ color: color }}
              labelStyle={{ color: '#94a3b8' }}
            />
            <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  return (
    <div className="w-full h-full grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto pr-2 pb-2">
      <ChartWrapper title="Mean Distance Error" dataKey="error" color="#ef4444" domain={['auto', 'auto']} />
      <ChartWrapper title="Inlier Ratio (%)" dataKey="inliers" color="#3b82f6" domain={[0, 100]} />
      <ChartWrapper title="Fitness (→ 1.0)" dataKey="fitness" color="#10b981" domain={[0, 1.05]} />
      <ChartWrapper title="RMSE (→ 0)" dataKey="rmse" color="#f59e0b" domain={['auto', 'auto']} />
    </div>
  );
}
