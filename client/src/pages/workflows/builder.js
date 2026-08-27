import React, { useState } from 'react';
import { useRouter } from 'next/router';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import PromptInputPanel from '@/components/PromptInputPanel';
import dynamic from 'next/dynamic';
import api from '@/services/api';
import { Save, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

const GraphPreviewPanel = dynamic(() => import('@/components/GraphPreviewPanel'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 bg-slate-50 flex items-center justify-center">
      <div className="text-slate-400 text-sm animate-pulse">Loading canvas...</div>
    </div>
  ),
});

export default function WorkflowBuilderPage() {
  const router = useRouter();
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [nodes, setNodes] = useState([]);
  const [edges, setEdges] = useState([]);
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState(null);

  const handleGenerate = async (prompt) => {
    setIsGenerating(true);
    setError(null);
    try {
      const res = await api.post('/workflows/generate', { prompt });
      if (res.data.success) {
        const { nodes: newNodes, edges: newEdges, meta: newMeta } = res.data.data;
        setNodes(newNodes);
        setEdges(newEdges);
        setMeta(newMeta);
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to generate workflow. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!nodes.length) return;
    setIsSaving(true);
    try {
      const res = await api.post('/workflows', {
        name: meta?.name || 'Generated Workflow',
        nodes,
        edges,
        status: 'draft',
        tags: ['ai-generated'],
        trigger_config: {},
      });
      if (res.data.success) {
        router.push(`/workflows/${res.data.data.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error?.message || 'Failed to save workflow. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <ProtectedRoute>
      <AppShell>
        {/* Full-bleed layout — cancel AppShell padding */}
        <div className="flex flex-col -m-6 h-[calc(100vh-64px)]">
          {/* Toolbar */}
          <div className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 shadow-sm shrink-0">
            <div className="flex items-center space-x-3">
              <Link href="/workflows" className="text-slate-400 hover:text-slate-600 transition-colors">
                <ArrowLeft className="w-5 h-5" />
              </Link>
              <div className="h-5 w-px bg-slate-200" />
              <span className="text-base font-semibold text-slate-800">AI Workflow Builder</span>
              {meta && (
                <span className="text-xs text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                  {meta.name || 'Generated Workflow'}
                </span>
              )}
            </div>
            <button
              onClick={handleSave}
              disabled={!nodes.length || isSaving}
              className={`btn-primary flex items-center px-4 py-1.5 ${(!nodes.length || isSaving) ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <Save className="w-4 h-4 mr-1.5" />
              <span className="text-sm">{isSaving ? 'Saving...' : 'Save as Workflow'}</span>
            </button>
          </div>

          {/* Error banner */}
          {error && (
            <div className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-sm text-red-700 shrink-0">
              {error}
            </div>
          )}

          {/* Main content */}
          <div className="flex flex-1 overflow-hidden">
            <PromptInputPanel
              onGenerate={handleGenerate}
              isGenerating={isGenerating}
              meta={meta}
            />
            <GraphPreviewPanel nodes={nodes} edges={edges} />
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
