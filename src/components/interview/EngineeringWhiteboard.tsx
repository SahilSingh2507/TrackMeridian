import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  InterviewWhiteboardEdge,
  InterviewWhiteboardEvaluation,
  InterviewWhiteboardNode,
} from '../../types/meridian';

interface EngineeringWhiteboardProps {
  title: string;
  kind: string;
  prompt: string;
  nodePalette: { type: string; label: string; color: string }[];
  initialNodes: InterviewWhiteboardNode[];
  initialEdges: InterviewWhiteboardEdge[];
  initialNotes?: string;
  evaluation: InterviewWhiteboardEvaluation | null;
  evaluating: boolean;
  readOnly?: boolean;
  onEvaluate: (payload: {
    nodes: InterviewWhiteboardNode[];
    edges: InterviewWhiteboardEdge[];
    notes: string;
  }) => Promise<void>;
}

export const EngineeringWhiteboard: React.FC<EngineeringWhiteboardProps> = ({
  title,
  kind,
  prompt,
  nodePalette,
  initialNodes,
  initialEdges,
  initialNotes = '',
  evaluation,
  evaluating,
  readOnly = false,
  onEvaluate,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [nodes, setNodes] = useState<InterviewWhiteboardNode[]>(initialNodes);
  const [edges, setEdges] = useState<InterviewWhiteboardEdge[]>(initialEdges);
  const [notes, setNotes] = useState(initialNotes);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    initialNodes[0]?.id || null
  );
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [edgeLabelDraft, setEdgeLabelDraft] = useState('Signal / Load / Flow');

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const handleAddNode = (item: { type: string; label: string }) => {
    if (readOnly) return;
    const idx = nodes.length;
    const nextNode: InterviewWhiteboardNode = {
      id: `wb-${Date.now()}-${idx}`,
      type: item.type,
      label: item.label,
      x: 110 + ((idx * 135) % 580),
      y: 95 + (Math.floor((idx * 135) / 580) * 115) % 240,
      spec: '',
    };
    setNodes((prev) => [...prev, nextNode]);
    setSelectedNodeId(nextNode.id);
  };

  const handleDeleteNode = (nodeId: string) => {
    if (readOnly) return;
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setEdges((prev) => prev.filter((e) => e.from !== nodeId && e.to !== nodeId));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
    if (connectFromId === nodeId) setConnectFromId(null);
  };

  const handleNodeClick = (nodeId: string) => {
    if (connectFromId) {
      if (connectFromId !== nodeId) {
        const exists = edges.some((e) => e.from === connectFromId && e.to === nodeId);
        if (!exists) {
          setEdges((prev) => [
            ...prev,
            {
              id: `wbe-${Date.now()}`,
              from: connectFromId,
              to: nodeId,
              label: edgeLabelDraft.trim() || 'Flow',
            },
          ]);
        }
      }
      setConnectFromId(null);
      return;
    }
    setSelectedNodeId(nodeId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || readOnly || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = 840 / Math.max(1, rect.width);
    const scaleY = 380 / Math.max(1, rect.height);
    const nx = Math.max(80, Math.min(760, (e.clientX - rect.left) * scaleX));
    const ny = Math.max(45, Math.min(335, (e.clientY - rect.top) * scaleY));
    setNodes((prev) =>
      prev.map((n) => (n.id === draggingId ? { ...n, x: Math.round(nx), y: Math.round(ny) } : n))
    );
  };

  const getColorForType = (type: string) =>
    nodePalette.find((p) => p.type === type)?.color || '#5E6853';

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.15em] text-[var(--accent-olive-strong)]">
            <Layers className="w-3.5 h-3.5" />
            <span>Interactive Engineering Whiteboard · {kind}</span>
          </div>
          <span className="text-[11.5px] font-mono-tech text-[var(--text-muted)]">
            {nodes.length} blocks · {edges.length} connections
          </span>
        </div>
        <h3 className="font-display text-[17px] font-semibold text-[var(--text-primary)]">{title}</h3>
        <p className="text-[13px] text-[var(--text-secondary)]">{prompt}</p>
      </div>

      {/* Node Palette */}
      {!readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {nodePalette.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => handleAddNode(item)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent-olive)] cursor-pointer transition-colors"
              >
                <Plus className="w-3 h-3 text-[var(--accent-olive-strong)]" />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={edgeLabelDraft}
              onChange={(e) => setEdgeLabelDraft(e.target.value)}
              placeholder="Connection label..."
              className="px-2.5 py-1.5 rounded-xl text-[12px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] w-40"
            />
            <button
              type="button"
              disabled={!selectedNode}
              onClick={() => {
                if (selectedNode) {
                  setConnectFromId((prev) => (prev ? null : selectedNode.id));
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium border cursor-pointer disabled:opacity-40 ${
                connectFromId
                  ? 'bg-[var(--accent-olive)] text-[#FCFBF8] border-[var(--accent-olive)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-primary)]'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>{connectFromId ? 'Click Target Block…' : 'Connect From Selected'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Interactive SVG Canvas */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] overflow-hidden relative">
        <svg
          ref={svgRef}
          viewBox="0 0 840 380"
          className="w-full h-[320px] sm:h-[380px] select-none touch-none"
          onPointerMove={handleSvgPointerMove}
          onPointerUp={() => setDraggingId(null)}
          onPointerLeave={() => setDraggingId(null)}
        >
          <defs>
            <pattern id="wb-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.07"
                strokeWidth="1"
              />
            </pattern>
            <marker
              id="wb-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#78836B" />
            </marker>
          </defs>

          <rect width="840" height="380" fill="url(#wb-grid)" />

          {/* Edges */}
          {edges.map((edge) => {
            const fromNode = nodes.find((n) => n.id === edge.from);
            const toNode = nodes.find((n) => n.id === edge.to);
            if (!fromNode || !toNode) return null;
            const mx = (fromNode.x + toNode.x) / 2;
            const my = (fromNode.y + toNode.y) / 2;
            return (
              <g key={edge.id}>
                <line
                  x1={fromNode.x}
                  y1={fromNode.y}
                  x2={toNode.x}
                  y2={toNode.y}
                  stroke="#78836B"
                  strokeWidth="2"
                  markerEnd="url(#wb-arrow)"
                />
                {edge.label && (
                  <g transform={`translate(${mx}, ${my - 8})`}>
                    <rect
                      x="-46"
                      y="-9"
                      width="92"
                      height="18"
                      rx="6"
                      fill="var(--bg-surface)"
                      stroke="var(--border-subtle)"
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10"
                      fill="var(--text-secondary)"
                      fontFamily="ui-monospace, monospace"
                    >
                      {edge.label.slice(0, 15)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSelected = node.id === selectedNodeId;
            const isConnectSource = node.id === connectFromId;
            const accent = getColorForType(node.type);
            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  handleNodeClick(node.id);
                  if (!readOnly && !connectFromId) setDraggingId(node.id);
                }}
                className="cursor-grab active:cursor-grabbing"
              >
                <rect
                  x="-72"
                  y="-28"
                  width="144"
                  height="56"
                  rx="12"
                  fill="var(--bg-surface)"
                  stroke={isConnectSource ? '#C49D54' : isSelected ? accent : 'var(--border-strong)'}
                  strokeWidth={isSelected || isConnectSource ? '2.2' : '1.2'}
                />
                <rect x="-72" y="-28" width="144" height="6" rx="3" fill={accent} />
                <text
                  y="-4"
                  textAnchor="middle"
                  fontSize="11.5"
                  fontWeight="600"
                  fill="var(--text-primary)"
                >
                  {node.label.slice(0, 21)}
                </text>
                <text
                  y="14"
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--text-muted)"
                  fontFamily="ui-monospace, monospace"
                >
                  {(node.spec || node.type).slice(0, 22)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Block Inspector & Design Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Block Inspector
            </span>
            {selectedNode && !readOnly && (
              <button
                type="button"
                onClick={() => handleDeleteNode(selectedNode.id)}
                className="inline-flex items-center gap-1 text-[11.5px] text-[var(--status-error)] hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" /> Remove
              </button>
            )}
          </div>
          {selectedNode ? (
            <div className="space-y-2.5">
              <input
                type="text"
                disabled={readOnly}
                value={selectedNode.label}
                onChange={(e) =>
                  setNodes((prev) =>
                    prev.map((n) => (n.id === selectedNode.id ? { ...n, label: e.target.value } : n))
                  )
                }
                placeholder="Block name"
                className="w-full px-3 py-2 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
              <input
                type="text"
                disabled={readOnly}
                value={selectedNode.spec || ''}
                onChange={(e) =>
                  setNodes((prev) =>
                    prev.map((n) => (n.id === selectedNode.id ? { ...n, spec: e.target.value } : n))
                  )
                }
                placeholder="Specs / ratings (e.g. 400V, FoS 2.2, 50k RPS)"
                className="w-full px-3 py-2 rounded-xl text-[12.5px] font-mono-tech bg-[var(--bg-canvas)] border border-[var(--border-subtle)]"
              />
            </div>
          ) : (
            <p className="text-[12.5px] text-[var(--text-muted)]">
              Click any block on the canvas to drag, connect, or edit its engineering ratings.
            </p>
          )}
        </div>

        <div className="lg:col-span-7 p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
          <label className="block text-[12px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Engineering Justification &amp; Failure-Mode Notes
          </label>
          <textarea
            rows={3}
            disabled={readOnly}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Summarize load/signal paths, safety factors, bottlenecks, and compliance assumptions..."
            className="w-full p-3 rounded-xl text-[13px] bg-[var(--bg-canvas)] border border-[var(--border-subtle)] focus:outline-none focus:border-[var(--accent-olive)]"
          />
          {!readOnly && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={evaluating || nodes.length === 0}
                onClick={() => void onEvaluate({ nodes, edges, notes })}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {evaluating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{evaluating ? 'Evaluating Diagram...' : 'Save & Evaluate Whiteboard'}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Evaluation Output */}
      {evaluation && (
        <div className="p-4 rounded-2xl bg-[var(--accent-olive-soft)] border border-[var(--accent-olive)]/35 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--accent-olive-strong)]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Whiteboard Design Evaluation</span>
            </div>
            <span className="font-mono-tech text-[14px] font-semibold text-[var(--text-primary)]">
              {evaluation.score}/100
            </span>
          </div>
          <p className="text-[13px] text-[var(--text-primary)]">{evaluation.feedback}</p>
          {evaluation.gaps.length > 0 && (
            <div className="text-[12px] text-[var(--status-warning)]">
              Suggested improvements: {evaluation.gaps.join(' · ')}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
