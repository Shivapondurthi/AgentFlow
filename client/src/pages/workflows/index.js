import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import AppShell from '@/components/AppShell';
import EmptyState from '@/components/EmptyState';
import Skeleton from '@/components/Skeleton';
import ProtectedRoute from '@/components/ProtectedRoute';
import api from '@/services/api';
import { Workflow, Plus, Search, MoreVertical, Copy, Trash2, Edit2, Sparkles } from 'lucide-react';
import Link from 'next/link';

export default function WorkflowsPage() {
  const router = useRouter();
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const fetchWorkflows = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (status) params.append('status', status);
      
      const res = await api.get(`/workflows?${params.toString()}`);
      if (res.data.success) {
        setWorkflows(res.data.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch workflows', err);
    } finally {
      setLoading(false);
    }
  }, [search, status]);

  useEffect(() => {
    fetchWorkflows();
  }, [fetchWorkflows]);

  const handleCreate = async () => {
    if (isCreating) return;
    setIsCreating(true);
    try {
      const res = await api.post('/workflows', { name: 'Untitled Workflow' });
      if (res.data.success) {
        router.push(`/workflows/${res.data.data.id}`);
      }
    } catch (err) {
      console.error('Failed to create workflow', err);
      setIsCreating(false);
    }
  };

  const handleDuplicate = async (id) => {
    try {
      await api.post(`/workflows/${id}/duplicate`);
      fetchWorkflows();
    } catch (err) {
      console.error('Failed to duplicate', err);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this workflow?')) return;
    try {
      await api.delete(`/workflows/${id}`);
      fetchWorkflows();
    } catch (err) {
      console.error('Failed to delete', err);
    }
  };

  const statusColors = {
    active: 'bg-emerald-100 text-emerald-700',
    draft: 'bg-slate-100 text-slate-700',
    paused: 'bg-amber-100 text-amber-700',
    archived: 'bg-red-100 text-red-700',
  };

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-2xl font-semibold text-slate-900">Workflows</h1>
            <div className="flex items-center space-x-3">
              <Link
                href="/workflows/builder"
                className="btn-secondary flex items-center"
              >
                <Sparkles className="w-4 h-4 mr-1.5 text-brand-600" />
                Generate with AI
              </Link>
              <button 
                onClick={handleCreate} 
                disabled={isCreating}
                className="btn-primary flex items-center"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                {isCreating ? 'Creating...' : 'Create Workflow'}
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search workflows..."
                className="input-field w-full pl-9 text-sm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              className="input-field text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
              <option value="paused">Paused</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          
          <div className="flex-1">
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-20 w-full" />)}
              </div>
            ) : workflows.length === 0 ? (
              <EmptyState
                icon={Workflow}
                title={search || status ? "No matching workflows" : "No workflows yet"}
                description={search || status ? "Try clearing your filters." : "Create your first workflow to start automating tasks."}
                action={!(search || status) && (
                  <button onClick={handleCreate} className="btn-secondary mt-4">
                    Create Workflow
                  </button>
                )}
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="p-4">Name</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Tags</th>
                      <th className="p-4 text-right">Updated</th>
                      <th className="p-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {workflows.map((wf) => (
                      <tr key={wf.id} className="hover:bg-slate-50 group transition-colors">
                        <td className="p-4">
                          <Link href={`/workflows/${wf.id}`} className="font-medium text-slate-900 hover:text-brand-600">
                            {wf.name}
                          </Link>
                          {wf.description && <div className="text-xs text-slate-500 mt-0.5 truncate max-w-xs">{wf.description}</div>}
                        </td>
                        <td className="p-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${statusColors[wf.status] || statusColors.draft}`}>
                            {wf.status}
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-1">
                            {wf.tags?.slice(0, 3).map(tag => (
                              <span key={tag} className="px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-medium border border-slate-200">
                                {tag}
                              </span>
                            ))}
                            {wf.tags?.length > 3 && (
                              <span className="px-1.5 py-0.5 text-slate-500 text-[10px] font-medium">+{wf.tags.length - 3}</span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-right text-xs text-slate-500">
                          {new Date(wf.updated_at).toLocaleDateString()}
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Link href={`/workflows/${wf.id}`} className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded" title="Edit">
                              <Edit2 className="w-4 h-4" />
                            </Link>
                            <button onClick={() => handleDuplicate(wf.id)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded" title="Duplicate">
                              <Copy className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(wf.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded" title="Delete">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
