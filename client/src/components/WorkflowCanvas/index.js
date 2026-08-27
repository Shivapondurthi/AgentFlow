import React, { useCallback } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  useReactFlow,
  ReactFlowProvider,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import useWorkflowStore from '@/store/workflowStore';
import CustomNode from './CustomNode';

const nodeTypes = {
  trigger: (props) => <CustomNode {...props} type="trigger" />,
  action: (props) => <CustomNode {...props} type="action" />,
  ai: (props) => <CustomNode {...props} type="ai" />,
  logic: (props) => <CustomNode {...props} type="logic" />,
};

function FlowWrapper() {
  const {
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onConnect,
    setSelectedNode,
    addNode,
  } = useWorkflowStore();

  const { screenToFlowPosition } = useReactFlow();

  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode = {
        id: `node_${Date.now()}`,
        type,
        position,
        data: { label: `New ${type}`, provider: null, operation: null, config: {}, requiredFields: [] },
      };

      addNode(newNode);
    },
    [screenToFlowPosition, addNode]
  );

  const onSelectionChange = useCallback(
    ({ nodes }) => {
      if (nodes.length === 1) {
        setSelectedNode(nodes[0]);
      } else {
        setSelectedNode(null);
      }
    },
    [setSelectedNode]
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onConnect={onConnect}
      onDrop={onDrop}
      onDragOver={onDragOver}
      onSelectionChange={onSelectionChange}
      nodeTypes={nodeTypes}
      fitView
      deleteKeyCode={['Backspace', 'Delete']}
      proOptions={{ hideAttribution: true }}
    >
      <Background color="#ccc" gap={16} />
      <Controls />
    </ReactFlow>
  );
}

export default function WorkflowCanvas() {
  return (
    <div className="w-full h-full bg-slate-50 relative">
      <ReactFlowProvider>
        <FlowWrapper />
      </ReactFlowProvider>
    </div>
  );
}
