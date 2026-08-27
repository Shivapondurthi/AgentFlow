import React from 'react';
import dynamic from 'next/dynamic';
import { Workflow } from 'lucide-react';

const ReactFlow = dynamic(
  () => import('@xyflow/react').then((mod) => mod.ReactFlow),
  { ssr: false }
);
const Background = dynamic(
  () => import('@xyflow/react').then((mod) => mod.Background),
  { ssr: false }
);
const Controls = dynamic(
  () => import('@xyflow/react').then((mod) => mod.Controls),
  { ssr: false }
);
const ReactFlowProvider = dynamic(
  () => import('@xyflow/react').then((mod) => mod.ReactFlowProvider),
  { ssr: false }
);

import '@xyflow/react/dist/style.css';
import CustomNode from '@/components/WorkflowCanvas/CustomNode';

const nodeTypes = {
  trigger: (props) => <CustomNode {...props} type="trigger" />,
  action: (props) => <CustomNode {...props} type="action" />,
  ai: (props) => <CustomNode {...props} type="ai" />,
  logic: (props) => <CustomNode {...props} type="logic" />,
};

function EmptyCanvas() {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 select-none">
      <Workflow className="w-16 h-16 mb-4 opacity-20" />
      <p className="text-base font-medium text-slate-500">Your generated workflow will appear here</p>
      <p className="text-sm mt-1">Type a prompt on the left and click Generate</p>
    </div>
  );
}

export default function GraphPreviewPanel({ nodes, edges }) {
  if (!nodes || nodes.length === 0) {
    return (
      <div className="flex-1 bg-slate-50">
        <EmptyCanvas />
      </div>
    );
  }

  return (
    <div className="flex-1 bg-slate-50 relative">
      <ReactFlowProvider>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#ccc" gap={16} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  );
}
