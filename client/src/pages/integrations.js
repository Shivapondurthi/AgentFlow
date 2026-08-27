import React from 'react';
import AppShell from '@/components/AppShell';
import EmptyState from '@/components/EmptyState';
import ProtectedRoute from '@/components/ProtectedRoute';
import { Blocks } from 'lucide-react';

export default function IntegrationsPage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-2xl font-semibold text-slate-900">Integrations</h1>
          </div>
          
          <div className="flex-1">
            <EmptyState
              icon={Blocks}
              title="No integrations connected"
              description="Connect third-party apps like Gmail and Slack to use in your workflows."
            />
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
