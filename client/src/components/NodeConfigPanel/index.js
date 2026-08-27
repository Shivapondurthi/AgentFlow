import React, { useState, useEffect } from 'react';
import useWorkflowStore from '@/store/workflowStore';
import { X } from 'lucide-react';

const PROVIDERS = ['slack', 'gmail', 'discord', 'google-sheets', 'openrouter', 'gemini'];

export default function NodeConfigPanel() {
  const { selectedNode, updateNodeData, setSelectedNode } = useWorkflowStore();
  const [configStr, setConfigStr] = useState('');

  useEffect(() => {
    if (selectedNode) {
      setConfigStr(JSON.stringify(selectedNode.data.config || {}, null, 2));
    }
  }, [selectedNode]);

  if (!selectedNode) {
    return null; // Hidden when no node is selected
  }

  const { data } = selectedNode;

  const handleChange = (field, value) => {
    updateNodeData(selectedNode.id, { [field]: value });
  };

  const handleConfigChange = (e) => {
    const val = e.target.value;
    setConfigStr(val);
    try {
      const parsed = JSON.parse(val);
      updateNodeData(selectedNode.id, { config: parsed });
    } catch (err) {
      // Allow intermediate invalid JSON states without crashing
    }
  };

  return (
    <div className="w-80 bg-white border-l border-slate-200 h-full shadow-lg flex flex-col z-20 relative">
      <div className="flex items-center justify-between p-4 border-b border-slate-100">
        <h2 className="text-sm font-semibold text-slate-800">Node Configuration</h2>
        <button 
          onClick={() => setSelectedNode(null)}
          className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 space-y-4 overflow-y-auto flex-1">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Node ID</label>
          <div className="text-xs text-slate-400 font-mono bg-slate-50 p-2 rounded">{selectedNode.id}</div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Label</label>
          <input
            type="text"
            className="input-field w-full text-sm"
            value={data.label || ''}
            onChange={(e) => handleChange('label', e.target.value)}
            placeholder="e.g. Send Slack Message"
          />
        </div>

        {selectedNode.type !== 'logic' && (
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Provider</label>
            <select
              className="input-field w-full text-sm"
              value={data.provider || ''}
              onChange={(e) => handleChange('provider', e.target.value || null)}
            >
              <option value="">Select Provider...</option>
              {PROVIDERS.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        )}

        {selectedNode.type !== 'logic' && (
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Operation</label>
            <input
              type="text"
              className="input-field w-full text-sm font-mono"
              value={data.operation || ''}
              onChange={(e) => handleChange('operation', e.target.value)}
              placeholder="e.g. postMessage"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Config (JSON)</label>
          <textarea
            className="input-field w-full text-xs font-mono h-40 resize-none"
            value={configStr}
            onChange={handleConfigChange}
            spellCheck="false"
          />
        </div>
      </div>
    </div>
  );
}
