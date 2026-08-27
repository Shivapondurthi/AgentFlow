import React from 'react';
import useWorkflowStore from '@/store/workflowStore';
import { Save, Copy, Play, Pause, AlertCircle, ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/router';

export default function WorkflowToolbar({ onSave, onDuplicate, onStatusToggle, isSaving }) {
  const router = useRouter();
  const { name, status, isDirty, setMetadata } = useWorkflowStore();

  return (
    <div className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 shadow-sm z-10 relative">
      <div className="flex items-center space-x-4">
        <button 
          onClick={() => router.push('/workflows')}
          className="text-slate-400 hover:text-slate-600 transition-colors"
          title="Back to Workflows"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="h-6 w-px bg-slate-200"></div>

        <input
          type="text"
          value={name}
          onChange={(e) => setMetadata({ name: e.target.value })}
          className="text-lg font-semibold text-slate-800 bg-transparent border-transparent hover:border-slate-200 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 rounded px-2 py-1 outline-none transition-all w-64"
          placeholder="Untitled Workflow"
        />

        {isDirty && (
          <span className="flex items-center text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
            <AlertCircle className="w-3.5 h-3.5 mr-1" />
            Unsaved changes
          </span>
        )}
      </div>

      <div className="flex items-center space-x-3">
        <div className="flex items-center bg-slate-100 rounded-lg p-1 mr-2">
          <button
            onClick={() => onStatusToggle('draft')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${status === 'draft' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Draft
          </button>
          <button
            onClick={() => onStatusToggle('active')}
            className={`flex items-center px-3 py-1 text-xs font-medium rounded-md transition-colors ${status === 'active' ? 'bg-emerald-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            {status === 'active' && <Play className="w-3 h-3 mr-1" />}
            Active
          </button>
        </div>

        <button 
          onClick={onDuplicate}
          className="btn-secondary flex items-center px-3 py-1.5"
          title="Duplicate Workflow"
        >
          <Copy className="w-4 h-4 mr-1.5" />
          <span className="text-sm">Duplicate</span>
        </button>
        
        <button 
          onClick={onSave}
          disabled={!isDirty || isSaving}
          className={`btn-primary flex items-center px-4 py-1.5 ${(!isDirty || isSaving) ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          <Save className="w-4 h-4 mr-1.5" />
          <span className="text-sm">{isSaving ? 'Saving...' : 'Save'}</span>
        </button>
      </div>
    </div>
  );
}
