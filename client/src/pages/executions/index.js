import React from 'react';
import AppShell from '@/components/AppShell';
import EmptyState from '@/components/EmptyState';
import ProtectedRoute from '@/components/ProtectedRoute';
import { Activity } from 'lucide-react';

export default function ExecutionsPage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-2xl font-semibold text-slate-900">Executions</h1>
          </div>
          
          <div className="flex-1">
            <EmptyState
              icon={Activity}
              title="No executions found"
              description="Run a workflow to see its execution history here."
            />
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
