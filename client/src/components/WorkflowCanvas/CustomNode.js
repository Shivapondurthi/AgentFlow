import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Play, Zap, Brain, GitBranch } from 'lucide-react';

const icons = {
  trigger: Play,
  action: Zap,
  ai: Brain,
  logic: GitBranch,
};

const colors = {
  trigger: 'bg-emerald-500',
  action: 'bg-blue-500',
  ai: 'bg-purple-500',
  logic: 'bg-amber-500',
};

export default function CustomNode({ data, type, selected }) {
  const Icon = icons[type] || Play;
  const bgColor = colors[type] || 'bg-slate-500';

  return (
    <div className={`relative flex items-center w-64 bg-white rounded-lg border-2 shadow-sm ${selected ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200'} transition-all`}>
      {/* Target handle (input) - Triggers don't have inputs */}
      {type !== 'trigger' && (
        <Handle 
          type="target" 
          position={Position.Left} 
          className="w-3 h-3 bg-slate-300 border-2 border-white"
        />
      )}

      {/* Node Icon */}
      <div className={`flex items-center justify-center w-12 h-12 rounded-l-md ${bgColor} text-white`}>
        <Icon className="w-5 h-5" />
      </div>

      {/* Node Content */}
      <div className="flex-1 px-3 py-2 overflow-hidden">
        <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-0.5">
          {type}
        </div>
        <div className="text-sm font-medium text-slate-900 truncate">
          {data.label || 'Untitled Node'}
        </div>
        {data.provider && (
          <div className="text-xs text-slate-500 truncate mt-1">
            {data.provider} • {data.operation || 'Configure...'}
          </div>
        )}
      </div>

      {/* Source handle (output) */}
      <Handle 
        type="source" 
        position={Position.Right} 
        className="w-3 h-3 bg-slate-300 border-2 border-white"
      />
    </div>
  );
}
