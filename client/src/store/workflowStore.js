import { create } from 'zustand';
import { applyNodeChanges, applyEdgeChanges, addEdge } from '@xyflow/react';

const useWorkflowStore = create((set, get) => ({
  workflowId: null,
  name: '',
  description: '',
  status: 'draft',
  tags: [],
  triggerConfig: {},
  nodes: [],
  edges: [],
  selectedNode: null,
  isDirty: false,

  setWorkflowData: (data) => {
    set({
      workflowId: data.id,
      name: data.name || '',
      description: data.description || '',
      status: data.status || 'draft',
      tags: data.tags || [],
      triggerConfig: data.trigger_config || {},
      nodes: data.nodes || [],
      edges: data.edges || [],
      selectedNode: null,
      isDirty: false,
    });
  },

  onNodesChange: (changes) => {
    set({
      nodes: applyNodeChanges(changes, get().nodes),
      isDirty: true,
    });
  },

  onEdgesChange: (changes) => {
    set({
      edges: applyEdgeChanges(changes, get().edges),
      isDirty: true,
    });
  },

  onConnect: (connection) => {
    set({
      edges: addEdge({ ...connection, animated: true }, get().edges),
      isDirty: true,
    });
  },

  addNode: (node) => {
    set({
      nodes: [...get().nodes, node],
      isDirty: true,
    });
  },

  updateNodeData: (id, dataUpdater) => {
    set({
      nodes: get().nodes.map((n) => {
        if (n.id === id) {
          // dataUpdater can be a function or an object
          const newData = typeof dataUpdater === 'function' ? dataUpdater(n.data) : { ...n.data, ...dataUpdater };
          return { ...n, data: newData };
        }
        return n;
      }),
      isDirty: true,
    });
    
    // Also update selectedNode if it's the one being modified
    const { selectedNode } = get();
    if (selectedNode && selectedNode.id === id) {
      const updatedNode = get().nodes.find(n => n.id === id);
      set({ selectedNode: updatedNode });
    }
  },

  setSelectedNode: (node) => {
    set({ selectedNode: node });
  },

  setMetadata: (updates) => {
    set({ ...updates, isDirty: true });
  },

  setTriggerConfig: (config) => {
    set({ triggerConfig: config, isDirty: true });
  },

  clearDirty: () => set({ isDirty: false }),
}));

export default useWorkflowStore;
