"use client";

import { memo, useMemo } from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { DnaGlyph } from "@/components/media/dna-glyph";
import { SensitiveMedia } from "@/components/media/sensitive-media";
import type { LineageEdge, LineageGraph, LineageNode } from "@/lib/api/types";
import { RELATIONSHIP_LABEL, formatDate, percent } from "@/lib/format";
import { cn } from "@/lib/utils";

type MgNodeData = Record<string, unknown> & LineageNode & { pHash?: string; isRoot: boolean };
type MgNode = Node<MgNodeData, "mg">;

const ROLE_LABEL: Record<LineageNode["role"], string> = {
  original: "Original",
  variant: "Variant",
  reupload: "Re-upload",
};

const LineageNodeCard = memo(function LineageNodeCard({ data, selected }: NodeProps<MgNode>) {
  return (
    <div
      className={cn(
        "w-44 overflow-hidden rounded-xl border bg-card text-left shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition-shadow",
        data.role === "original" && "border-foreground/40",
        selected && "ring-2 ring-foreground",
      )}
    >
      <Handle type="target" position={Position.Left} className="!size-2 !border-0 !bg-foreground/40" isConnectable={false} />
      {data.blobKey ? (
        <SensitiveMedia blobKey={data.blobKey} alt={data.label} sensitive={data.sensitive} className="aspect-[4/3] w-full" compact />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center bg-muted/60">
          <DnaGlyph hash={data.pHash} className="size-14" label="Fingerprint only" />
        </div>
      )}
      <div className="space-y-0.5 border-t px-3 py-2">
        <span
          className={cn(
            "inline-block rounded px-1.5 py-px text-[10px] font-medium",
            data.role === "original" ? "bg-foreground text-background" : data.role === "variant" ? "bg-status-danger/12 text-status-danger" : "bg-muted text-foreground",
          )}
        >
          {ROLE_LABEL[data.role]}
        </span>
        <p className="truncate pt-1 text-[12px] font-medium">{data.label}</p>
        <p className="truncate text-[10px] text-muted-foreground">
          {[data.platform, formatDate(data.at)].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Handle type="source" position={Position.Right} className="!size-2 !border-0 !bg-foreground/40" isConnectable={false} />
    </div>
  );
});

const nodeTypes = { mg: LineageNodeCard };

const EDGE_WORD: Record<LineageEdge["relationship"], string> = {
  exact_copy: "copy",
  near_duplicate: "same",
  modified_variant: "edited",
  possible_relation: "related?",
  unrelated: "",
};

function layout(graph: LineageGraph, hashes: Record<string, string | undefined>) {
  const incoming = new Map<string, LineageEdge>();
  graph.edges.forEach((e) => incoming.set(e.target, e));
  const depth = new Map<string, number>();
  const depthOf = (id: string, guard = 0): number => {
    if (depth.has(id)) return depth.get(id)!;
    const parent = incoming.get(id);
    const d = parent && guard < 50 ? depthOf(parent.source, guard + 1) + 1 : 0;
    depth.set(id, d);
    return d;
  };
  graph.nodes.forEach((n) => depthOf(n.id));

  const columns = new Map<number, LineageNode[]>();
  graph.nodes.forEach((n) => {
    const d = depth.get(n.id)!;
    columns.set(d, [...(columns.get(d) ?? []), n]);
  });

  const X = 300;
  const Y = 250;
  const tallest = Math.max(...Array.from(columns.values()).map((c) => c.length));
  const nodes: MgNode[] = [];
  columns.forEach((col, d) => {
    const sorted = [...col].sort((a, b) => (a.role === "original" ? -1 : b.role === "original" ? 1 : a.at.localeCompare(b.at)));
    const offset = ((tallest - sorted.length) * Y) / 2;
    sorted.forEach((n, i) => {
      nodes.push({
        id: n.id,
        type: "mg",
        position: { x: d * X, y: offset + i * Y },
        // Known size up front so fitView frames the graph before images load.
        initialWidth: 176,
        initialHeight: 216,
        data: { ...n, pHash: hashes[n.id], isRoot: d === 0 },
      });
    });
  });

  const edges: Edge[] = graph.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: "smoothstep",
    label: `${percent(e.similarity)} ${EDGE_WORD[e.relationship]}`,
    labelBgPadding: [6, 3] as [number, number],
    labelBgBorderRadius: 6,
    labelStyle: { fontSize: 10, fontWeight: 500 },
    animated: e.relationship === "modified_variant",
    style: {
      strokeWidth: e.relationship === "modified_variant" ? 1.75 : 1.25,
      strokeDasharray: e.relationship === "possible_relation" ? "4 4" : undefined,
    },
    markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14 },
  }));

  return { nodes, edges };
}

export function LineageMap({
  graph,
  hashes = {},
  onNodeSelect,
  onEdgeSelect,
  className,
}: {
  graph: LineageGraph;
  hashes?: Record<string, string | undefined>;
  onNodeSelect?: (node: LineageNode) => void;
  onEdgeSelect?: (edge: LineageEdge) => void;
  className?: string;
}) {
  const { nodes, edges } = useMemo(() => layout(graph, hashes), [graph, hashes]);

  return (
    <div className={cn("h-[32rem] overflow-hidden rounded-xl border bg-surface", className)}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
        minZoom={0.3}
        maxZoom={1.8}
        nodesDraggable
        nodesConnectable={false}
        edgesFocusable
        proOptions={{ hideAttribution: true }}
        onNodeClick={(_, n) => onNodeSelect?.(graph.nodes.find((x) => x.id === n.id)!)}
        onEdgeClick={(_, e) => onEdgeSelect?.(graph.edges.find((x) => x.id === e.id)!)}
      >
        <Background gap={18} size={1} color="var(--border)" />
        <Controls showInteractive={false} position="bottom-right" />
      </ReactFlow>
    </div>
  );
}

/** Text equivalent of the map — for screen readers, reports and quick scanning. */
export function LineageList({ graph }: { graph: LineageGraph }) {
  const name = (id: string) => graph.nodes.find((n) => n.id === id)?.label ?? id;
  if (!graph.edges.length) return <p className="text-sm text-muted-foreground">No relationships found between these items yet.</p>;
  return (
    <ul className="divide-y rounded-xl border text-[13px]">
      {graph.edges.map((e) => (
        <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5">
          <span className="font-medium">{name(e.source)}</span>
          <span className="text-muted-foreground">→</span>
          <span className="font-medium">{name(e.target)}</span>
          <span className="ml-auto text-xs text-muted-foreground tabular">
            {RELATIONSHIP_LABEL[e.relationship]} · {percent(e.similarity)}
          </span>
        </li>
      ))}
    </ul>
  );
}
