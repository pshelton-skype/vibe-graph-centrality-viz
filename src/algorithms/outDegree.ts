// ─── Out-Degree Centrality — Step-Capturing Runner ───────────────────────────
//
// Algorithm:
//   For each node v (processed in lexicographic order):
//     Count the number of outgoing edges (out-degree).
//   Normalise each count by (n − 1), the maximum possible out-degree in a
//   directed graph with n nodes.
//
// Snapshot granularity (fine — one frame per outgoing edge counted):
//   1. Init snapshot  — all scores zero.
//   2. For each source node v:
//        a. Announce snapshot — highlight node v.
//        b. For each outgoing edge (sorted by edge id):
//             • Snapshot showing that edge being traversed and v's count
//               incrementing.
//   3. Normalise snapshot — show final normalised scores.
//   4. Complete snapshot — full ranking.
//
// Node visualisation: colour intensity ∝ cumulative out-degree count so far.
// Edge visualisation: highlight the edge currently being counted; dim edges
//   already counted; grey out edges not yet reached.

import type { GraphDefinition } from '../models/Graph';
import type {
  AlgorithmResult,
  AlgorithmRunner,
  AlgorithmStateSnapshot,
  EdgeSnapshot,
  NodeSnapshot,
  StepSnapshot,
} from '../models/Snapshot';

// ─── Snapshot factories ───────────────────────────────────────────────────────

function buildNodeSnapshots(
  graph: GraphDefinition,
  counts: Map<string, number>,
  maxCount: number,
  currentNodeId: string | null,
): NodeSnapshot[] {
  return graph.nodes.map((n) => {
    const count = counts.get(n.id) ?? 0;
    return {
      id: n.id,
      score: maxCount > 0 ? count / maxCount : 0,
      highlighted: n.id === currentNodeId,
      annotation: count > 0 ? String(count) : undefined,
    };
  });
}

function buildEdgeSnapshots(
  graph: GraphDefinition,
  activeEdgeId: string | null,
  visitedEdgeIds: Set<string>,
): EdgeSnapshot[] {
  return graph.edges.map((e) => ({
    id: e.id,
    score: 0,
    active: e.id === activeEdgeId,
    visited: visitedEdgeIds.has(e.id),
    pathCount: 0,
  }));
}

// ─── Main runner ──────────────────────────────────────────────────────────────

export const outDegreeRunner: AlgorithmRunner = {
  id: 'out-degree',
  label: 'Out-Degree Centrality',
  description:
    'Scores each node by the fraction of other nodes it points to. ' +
    'High-score nodes send many outgoing connections.',

  supports(_graph: GraphDefinition): boolean {
    return true;
  },

  run(graph: GraphDefinition): AlgorithmResult {
    const n = graph.nodes.length;
    const maxPossible = Math.max(1, n - 1); // normalisation denominator

    const counts = new Map<string, number>(
      graph.nodes.map((node) => [node.id, 0]),
    );
    const visitedEdges = new Set<string>();

    const steps: StepSnapshot[] = [];
    let stepIndex = 0;

    const makeState = (
      currentNodeId: string | null,
      activeEdgeId: string | null,
      extra?: Partial<AlgorithmStateSnapshot>,
    ): AlgorithmStateSnapshot => {
      const rankedNodes = [...counts.entries()]
        .map(([id, c]) => ({ id, score: c / maxPossible }))
        .sort((a, b) => b.score - a.score);

      return {
        currentPairLabel: currentNodeId
          ? activeEdgeId
            ? `Counting edge ${activeEdgeId} from node ${currentNodeId}`
            : `Processing node ${currentNodeId}`
          : undefined,
        sourceNodeId: currentNodeId ?? undefined,
        targetNodeId: activeEdgeId
          ? graph.edges.find((e) => e.id === activeEdgeId)?.target
          : undefined,
        visitedNodeIds: graph.nodes
          .filter((nd) => (counts.get(nd.id) ?? 0) > 0)
          .map((nd) => nd.id),
        edgeScores: Object.fromEntries(graph.edges.map((e) => [e.id, 0])),
        rankedEdges: rankedNodes.map((rn) => ({ id: rn.id, score: rn.score })),
        ...extra,
      };
    };

    // ── Step 0: Init ───────────────────────────────────────────────────────────
    steps.push({
      stepIndex: stepIndex++,
      title: 'Initialise',
      description:
        `Out-degree centrality counts outgoing edges for each node, then normalises ` +
        `by ${maxPossible} (the maximum possible out-degree in this ${n}-node graph). ` +
        `All counts start at 0.`,
      nodes: buildNodeSnapshots(graph, counts, maxPossible, null),
      edges: buildEdgeSnapshots(graph, null, visitedEdges),
      algorithmState: makeState(null, null),
    });

    const sortedNodes = [...graph.nodes].sort((a, b) =>
      a.id.localeCompare(b.id),
    );

    for (const sourceNode of sortedNodes) {
      const s = sourceNode.id;

      const outEdges = graph.edges
        .filter((e) => e.source === s)
        .sort((a, b) => a.id.localeCompare(b.id));

      // ── Announce this node ─────────────────────────────────────────────────
      steps.push({
        stepIndex: stepIndex++,
        title: `Count outgoing edges for ${s}`,
        description:
          outEdges.length === 0
            ? `Node ${s} has no outgoing edges — its out-degree is 0.`
            : `Node ${s} has ${outEdges.length} outgoing edge${outEdges.length > 1 ? 's' : ''}: ` +
              `${outEdges.map((e) => e.id).join(', ')}. Counting each one.`,
        nodes: buildNodeSnapshots(graph, counts, maxPossible, s),
        edges: buildEdgeSnapshots(graph, null, visitedEdges),
        algorithmState: makeState(s, null, { frontierNodeIds: [s] }),
      });

      // ── One snapshot per outgoing edge ─────────────────────────────────────
      for (const edge of outEdges) {
        counts.set(s, (counts.get(s) ?? 0) + 1);
        visitedEdges.add(edge.id);
        const currentCount = counts.get(s)!;
        const normScore = currentCount / maxPossible;

        steps.push({
          stepIndex: stepIndex++,
          title: `Edge ${edge.id} counted from ${s} (out-degree: ${currentCount})`,
          description:
            `Edge ${edge.id} goes from ${s} to ${edge.target}. ` +
            `${s}'s out-degree count increases to ${currentCount} ` +
            `(normalised score: ${normScore.toFixed(3)}).`,
          nodes: buildNodeSnapshots(graph, counts, maxPossible, s),
          edges: buildEdgeSnapshots(graph, edge.id, visitedEdges),
          algorithmState: makeState(s, edge.id, { frontierNodeIds: [s] }),
        });
      }
    }

    // ── Normalise snapshot ─────────────────────────────────────────────────────
    const finalScores = new Map<string, number>(
      [...counts.entries()].map(([id, c]) => [id, c / maxPossible]),
    );
    const maxCount = Math.max(...counts.values(), 1);

    steps.push({
      stepIndex: stepIndex++,
      title: 'Normalise scores',
      description:
        `All out-degrees are divided by ${maxPossible} so scores range from 0 to 1. ` +
        `A score of 1.0 means this node points to every other node.`,
      nodes: buildNodeSnapshots(graph, counts, maxCount, null),
      edges: buildEdgeSnapshots(graph, null, visitedEdges),
      algorithmState: {
        edgeScores: Object.fromEntries(graph.edges.map((e) => [e.id, 0])),
        rankedEdges: [...finalScores.entries()]
          .map(([id, score]) => ({ id, score }))
          .sort((a, b) => b.score - a.score),
      },
    });

    // ── Final snapshot ─────────────────────────────────────────────────────────
    const rankedFinal = [...finalScores.entries()]
      .map(([id, score]) => ({ id, score }))
      .sort((a, b) => b.score - a.score);

    steps.push({
      stepIndex: stepIndex++,
      title: 'Complete',
      description:
        `Out-degree centrality is complete. ` +
        `The most prolific sender is node ${rankedFinal[0]?.id ?? '—'} ` +
        `with a normalised score of ${(rankedFinal[0]?.score ?? 0).toFixed(3)} ` +
        `(${counts.get(rankedFinal[0]?.id ?? '') ?? 0} outgoing edge${counts.get(rankedFinal[0]?.id ?? '') !== 1 ? 's' : ''}).`,
      nodes: buildNodeSnapshots(graph, counts, maxCount, null),
      edges: buildEdgeSnapshots(graph, null, new Set(graph.edges.map((e) => e.id))),
      algorithmState: {
        edgeScores: Object.fromEntries(graph.edges.map((e) => [e.id, 0])),
        rankedEdges: rankedFinal,
      },
    });

    return {
      algorithmId: 'out-degree',
      graphId: graph.id,
      steps,
      finalEdgeScores: {},
      finalNodeScores: Object.fromEntries(finalScores),
    };
  },
};
