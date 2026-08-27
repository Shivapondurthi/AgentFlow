import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import NodePalette from '@/components/NodePalette';
import NodeConfigPanel from '@/components/NodeConfigPanel';
import WorkflowToolbar from '@/components/WorkflowToolbar';
import useWorkflowStore from '@/store/workflowStore';
import api from '@/services/api';
import Skeleton from '@/components/Skeleton';
import dynamic from 'next/dynamic';

const WorkflowCanvas = dynamic(() => import('@/components/WorkflowCanvas'), {
  ssr: false,
});

export default function WorkflowEditorPage() {
  const router = useRouter();
  const { id } = router.query;
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const {
    setWorkflowData,
    name,
    description,
    status,
    tags,
    triggerConfig,
    nodes,
    edges,
    clearDirty,
  } = useWorkflowStore();

  const fetchWorkflow = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get(`/workflows/${id}`);
      if (res.data.success) {
        setWorkflowData(res.data.data);
      } else {
        router.push('/workflows');
      }
    } catch (err) {
      console.error('Failed to load workflow', err);
      router.push('/workflows');
    } finally {
      setLoading(false);
    }
  }, [id, setWorkflowData, router]);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload = {
        name,
        description,
        status,
        tags,
        trigger_config: triggerConfig,
        nodes,
        edges,
      };
      const res = await api.put(`/workflows/${id}`, payload);
      if (res.data.success) {
        clearDirty();
      }
    } catch (err) {
      console.error('Failed to save workflow', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicate = async () => {
    try {
      const res = await api.post(`/workflows/${id}/duplicate`);
      if (res.data.success) {
        router.push(`/workflows/${res.data.data.id}`);
      }
    } catch (err) {
      console.error('Failed to duplicate workflow', err);
    }
  };

  const handleStatusToggle = (newStatus) => {
    useWorkflowStore.getState().setMetadata({ status: newStatus });
  };

  return (
    <ProtectedRoute>
      <AppShell>
        {loading ? (
          <div className="flex flex-col h-full items-center justify-center space-y-4">
            <Skeleton className="h-14 w-full rounded" />
            <div className="flex-1 w-full flex space-x-4">
              <Skeleton className="w-64 h-full rounded" />
              <Skeleton className="flex-1 h-full rounded" />
              <Skeleton className="w-80 h-full rounded" />
            </div>
          </div>
        ) : (
          <div className="flex flex-col h-[calc(100vh-64px)] -m-6"> {/* Negative margin to cancel AppShell padding and go full screen */}
            <WorkflowToolbar 
              onSave={handleSave} 
              onDuplicate={handleDuplicate} 
              onStatusToggle={handleStatusToggle}
              isSaving={isSaving}
            />
            <div className="flex flex-1 overflow-hidden relative">
              <NodePalette />
              <div className="flex-1 relative">
                <WorkflowCanvas />
              </div>
              <NodeConfigPanel />
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}
