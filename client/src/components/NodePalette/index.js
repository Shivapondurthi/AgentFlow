import React from 'react';
import { Play, Zap, Brain, GitBranch } from 'lucide-react';

const nodeTypes = [
  { type: 'trigger', label: 'Trigger', icon: Play, desc: 'Starts the workflow', color: 'bg-emerald-50 text-emerald-600 border-emerald-200 hover:border-emerald-400' },
  { type: 'action', label: 'Action', icon: Zap, desc: 'Performs a task', color: 'bg-blue-50 text-blue-600 border-blue-200 hover:border-blue-400' },
  { type: 'ai', label: 'AI', icon: Brain, desc: 'Generates content', color: 'bg-purple-50 text-purple-600 border-purple-200 hover:border-purple-400' },
  { type: 'logic', label: 'Logic', icon: GitBranch, desc: 'Branches & rules', color: 'bg-amber-50 text-amber-600 border-amber-200 hover:border-amber-400' },
];

export default function NodePalette() {
  const onDragStart = (event, nodeType) => {
    event.dataTransfer.setData('application/reactflow', nodeType);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div className="w-64 bg-white border-r border-slate-200 h-full flex flex-col z-10 shadow-sm">
      <div className="p-4 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-800">Nodes</h2>
        <p className="text-xs text-slate-500 mt-1">Drag and drop onto canvas</p>
      </div>
      <div className="p-4 space-y-3 overflow-y-auto flex-1">
        {nodeTypes.map((node) => {
          const Icon = node.icon;
          return (
            <div
              key={node.type}
              className={`flex items-start p-3 rounded-lg border cursor-grab active:cursor-grabbing transition-colors ${node.color}`}
              onDragStart={(event) => onDragStart(event, node.type)}
              draggable
            >
              <Icon className="w-5 h-5 mt-0.5 shrink-0" />
              <div className="ml-3">
                <div className="text-sm font-medium">{node.label}</div>
                <div className="text-xs opacity-80 mt-0.5">{node.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
