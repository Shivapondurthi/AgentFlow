import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import MetricGrid from '@/components/MetricGrid';
import api from '@/services/api';

const DashboardPage = () => {
  const [health, setHealth] = useState(null);
  const [stats, setStats] = useState({ totalWorkflows: 0, activeWorkflows: 0 });

  useEffect(() => {
    api.get('/health').then((res) => setHealth(res.data?.data ?? null)).catch(() => setHealth(null));
    api.get('/workflows/dashboard').then((res) => setStats(res.data?.data ?? { totalWorkflows: 0, activeWorkflows: 0 })).catch(() => {});
  }, []);

  return (
    <ProtectedRoute>
      <AppShell>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Operator console. Workflow metrics and live execution panels arrive in Phases 2–6.
        </p>

        <div className="mt-6 space-y-6">
          <MetricGrid
            metrics={[
              { label: 'Active workflows', value: `${stats.activeWorkflows} / ${stats.totalWorkflows}`, hint: 'Currently enabled' },
              { label: 'Executions (24h)', value: '—', hint: 'Phase 4' },
              { label: 'Success rate', value: '—', hint: 'Phase 4' },
              {
                label: 'Backend status',
                value: health ? 'Online' : 'Offline',
                accent: health ? 'text-emerald-600' : 'text-red-600',
                hint: health ? `Data layer: ${health.dataLayer}` : 'Server unreachable',
              },
            ]}
          />

          <div className="card p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Recent executions</h2>
            <div className="mt-4 h-40 rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm text-slate-400 flex items-center justify-center">
              Live execution feed appears here once the execution engine is wired up.
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
};

export default DashboardPage;
