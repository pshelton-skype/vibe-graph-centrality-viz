// ─── Algorithm Step Snapshot ──────────────────────────────────────────────────
// The rendering engine consumes only this interface; algorithm runners
// produce it.  Adding a new algorithm = adding a new runner that emits
// StepSnapshot[].  The visualizer never needs to change.

/** Visual state for a single node at one step. */
export interface NodeSnapshot {
  id: string;
  /** 0-1 normalised score for colour intensity. */
  score: number;
  highlighted: boolean;
  /** Short annotation shown inside the node, e.g. visit depth. */
  annotation?: string;
}

/** Visual state for a single edge at one step. */
export interface EdgeSnapshot {
  id: string;
  /** 0-1 normalised score for stroke width / colour. */
  score: number;
  /** Bright highlight — currently on an active path. */
  active: boolean;
  /** Dimmed — already processed and not on any active path. */
  visited: boolean;
  /** Raw count of shortest paths that cross this edge so far. */
  pathCount: number;
}

/**
 * Algorithm-specific state that the side panel surfaces.
 * All fields are optional so the same type works for every algorithm.
 */
export interface AlgorithmStateSnapshot {
  /** E.g. "BFS from A to G" */
  currentPairLabel?: string;
  sourceNodeId?: string;
  targetNodeId?: string;
  /** Nodes whose shortest-path distance is currently being explored. */
  frontierNodeIds?: string[];
  /** Nodes whose distances are finalised at this step. */
  visitedNodeIds?: string[];
  /** Current un-normalised edge path counts (edge id → count). */
  edgePathCounts?: Record<string, number>;
  /** Current normalised edge scores (edge id → score 0-1). */
  edgeScores?: Record<string, number>;
  /** Ranked edge list at this step (edge id, score). */
  rankedEdges?: Array<{ id: string; score: number }>;
  /** VoteRank-specific: per-node voting weight. */
  voteWeights?: Record<string, number>;
}

/** One frame in the algorithm's execution timeline. */
export interface StepSnapshot {
  stepIndex: number;
  /** Human-readable title for this step (shown above side panel). */
  title: string;
  /** One or two sentences explaining what just happened. */
  description: string;
  nodes: NodeSnapshot[];
  edges: EdgeSnapshot[];
  algorithmState: AlgorithmStateSnapshot;
}

/** Full result produced by one algorithm run over one graph. */
export interface AlgorithmResult {
  algorithmId: string;
  graphId: string;
  steps: StepSnapshot[];
  /** Final normalised scores after all steps complete. */
  finalEdgeScores: Record<string, number>;
  finalNodeScores: Record<string, number>;
}

// ─── Algorithm Registry Contract ─────────────────────────────────────────────
// Implement this interface to register a new algorithm.

import type { GraphDefinition } from './Graph';

export interface AlgorithmRunner {
  id: string;
  label: string;
  description: string;
  /** Returns true when the algorithm is valid for the given graph. */
  supports(graph: GraphDefinition): boolean;
  /** Synchronously compute and return every step. */
  run(graph: GraphDefinition): AlgorithmResult;
}
