// ─── Edge Betweenness Centrality — Step-Capturing Runner ─────────────────────
//
// Algorithm (Brandes, 2001 — directed, unweighted variant):
//   For each source node s:
//     1. BFS to compute shortest-path distances and sigma(s,v) counts.
//     2. Back-propagate dependency deltas onto edges.
//     3. Capture a snapshot after each source node is fully processed.
//
// Extra snapshots are also emitted at finer granularity:
//   • One snapshot per BFS level expansion (frontier advance).
//   • One snapshot per back-prop step.
// This gives the timeline enough frames to be pedagogically useful.
//
// Determinism guarantees:
//   • Node iteration order: lexicographic by node id.
//   • BFS queue: FIFO, neighbours sorted lexicographically by edge id.
//   • Tie-breaking for equal sigma values: lexicographic predecessor id.

import type { GraphDefinition } from '../models/Graph';
import type {
  AlgorithmResult,
  AlgorithmRunner,
  AlgorithmStateSnapshot,
  EdgeSnapshot,
  NodeSnapshot,
  StepSnapshot,
} from '../models/Snapshot';

// ─── Internal helpers ─────────────────────────────────────────────────────────

interface BfsResult {
  /** sigma[v] = number of shortest paths from source to v */
  sigma: Map<string, number>;
  /** dist[v] = shortest-path distance from source to v (-1 = unreachable) */
  dist: Map<string, number>;
  /** pred[v] = edges e=(u,v) that lie on a shortest path to v */
  predEdges: Map<string, string[]>;
  /** BFS order (for back-propagation — reversed) */
  order: string[];
}

function bfs(source: string, graph: GraphDefinition): BfsResult {
  const sigma = new Map<string, number>();
  const dist = new Map<string, number>();
  const predEdges = new Map<string, string[]>();
  const order: string[] = [];

  for (const n of graph.nodes) {
    sigma.set(n.id, 0);
    dist.set(n.id, -1);
    predEdges.set(n.id, []);
  }

  sigma.set(source, 1);
  dist.set(source, 0);

  const queue: string[] = [source];

  while (queue.length > 0) {
    const v = queue.shift()!;
    order.push(v);

    // Collect outgoing neighbours sorted deterministically by edge id.
    const outEdges = graph.edges
      .filter((e) => e.source === v)
      .sort((a, b) => a.id.localeCompare(b.id));

    for (const edge of outEdges) {
      const w = edge.target;
      // First time we reach w?
      if (dist.get(w) === -1) {
        dist.set(w, dist.get(v)! + 1);
        queue.push(w);
      }
      // Is this a shortest-path edge?
      if (dist.get(w) === dist.get(v)! + 1) {
        sigma.set(w, sigma.get(w)! + sigma.get(v)!);
        predEdges.get(w)!.push(edge.id);
      }
    }
  }

  return { sigma, dist, predEdges, order };
}

// ─── Snapshot factories ───────────────────────────────────────────────────────

function buildNodeSnapshots(
  graph: GraphDefinition,
  finalNodeScores: Map<string, number>,
  highlightedIds: Set<string>,
  frontierIds: Set<string>,
): NodeSnapshot[] {
  const maxScore = Math.max(1, ...finalNodeScores.values());
  return graph.nodes.map((n) => ({
    id: n.id,
    score: (finalNodeScores.get(n.id) ?? 0) / maxScore,
    highlighted: highlightedIds.has(n.id),
    annotation: frontierIds.has(n.id) ? '●' : undefined,
  }));
}

function buildEdgeSnapshots(
  graph: GraphDefinition,
  edgePathCounts: Map<string, number>,
  activeEdgeIds: Set<string>,
  visitedEdgeIds: Set<string>,
  maxCount: number,
): EdgeSnapshot[] {
  return graph.edges.map((e) => {
    const count = edgePathCounts.get(e.id) ?? 0;
    return {
      id: e.id,
      score: maxCount > 0 ? count / maxCount : 0,
      active: activeEdgeIds.has(e.id),
      visited: visitedEdgeIds.has(e.id),
      pathCount: count,
    };
  });
}

function rankedEdges(
  edgeScores: Map<string, number>,
): Array<{ id: string; score: number }> {
  return [...edgeScores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}

function normaliseEdgeScores(
  counts: Map<string, number>,
): Map<string, number> {
  const max = Math.max(1, ...counts.values());
  const result = new Map<string, number>();
  for (const [k, v] of counts) result.set(k, v / max);
  return result;
}

// ─── Main runner ──────────────────────────────────────────────────────────────

export const edgeBetweennessRunner: AlgorithmRunner = {
  id: 'edge-betweenness',
  label: 'Edge Betweenness Centrality',
  description:
    'Counts how often each edge lies on the shortest path between every pair of nodes. ' +
    'Edges with high scores are critical "bridges" in the network.',

  supports(_graph: GraphDefinition): boolean {
    return true; // works for both directed and undirected
  },

  run(graph: GraphDefinition): AlgorithmResult {
    // Cumulative edge counts across all source nodes processed so far.
    const cumulativeCounts = new Map<string, number>();
    for (const e of graph.edges) cumulativeCounts.set(e.id, 0);

    const steps: StepSnapshot[] = [];
    let stepIndex = 0;

    // Sorted source nodes for deterministic order.
    const sortedNodes = [...graph.nodes].sort((a, b) =>
      a.id.localeCompare(b.id),
    );

    // Track which edges have been fully back-propagated so far.
    const processedEdges = new Set<string>();

    // Emit initial "start" snapshot.
    steps.push({
      stepIndex: stepIndex++,
      title: 'Initialise',
      description:
        'All edge betweenness counts start at 0. ' +
        'We will iterate over every source node and run BFS to trace shortest paths.',
      nodes: buildNodeSnapshots(
        graph,
        new Map(graph.nodes.map((n) => [n.id, 0])),
        new Set(),
        new Set(),
      ),
      edges: buildEdgeSnapshots(
        graph,
        cumulativeCounts,
        new Set(),
        new Set(),
        1,
      ),
      algorithmState: {
        edgePathCounts: Object.fromEntries(cumulativeCounts),
        edgeScores: Object.fromEntries(normaliseEdgeScores(cumulativeCounts)),
        rankedEdges: rankedEdges(cumulativeCounts),
      } satisfies AlgorithmStateSnapshot,
    });

    for (const sourceNode of sortedNodes) {
      const s = sourceNode.id;

      // ── Step: announce BFS source ──────────────────────────────────────────
      steps.push({
        stepIndex: stepIndex++,
        title: `BFS from source ${s}`,
        description:
          `Starting BFS from node ${s}. ` +
          `We will discover all nodes reachable from ${s} and count the number of shortest paths to each.`,
        nodes: buildNodeSnapshots(
          graph,
          new Map(graph.nodes.map((n) => [n.id, 0])),
          new Set([s]),
          new Set([s]),
        ),
        edges: buildEdgeSnapshots(
          graph,
          cumulativeCounts,
          new Set(),
          processedEdges,
          Math.max(1, ...cumulativeCounts.values()),
        ),
        algorithmState: {
          currentPairLabel: `BFS source: ${s}`,
          sourceNodeId: s,
          frontierNodeIds: [s],
          visitedNodeIds: [...processedEdges].map(() => '').filter(Boolean),
          edgePathCounts: Object.fromEntries(cumulativeCounts),
          edgeScores: Object.fromEntries(normaliseEdgeScores(cumulativeCounts)),
          rankedEdges: rankedEdges(cumulativeCounts),
        } satisfies AlgorithmStateSnapshot,
      });

      const { sigma, dist, predEdges, order } = bfs(s, graph);

      // ── BFS level-by-level snapshots ───────────────────────────────────────
      const levels = new Map<number, string[]>();
      for (const v of order) {
        const d = dist.get(v)!;
        if (!levels.has(d)) levels.set(d, []);
        levels.get(d)!.push(v);
      }

      const visitedSoFar = new Set<string>([s]);
      for (const [level, levelNodes] of [...levels.entries()].sort(
        (a, b) => a[0] - b[0],
      )) {
        if (level === 0) continue; // source already announced
        const frontier = new Set(levelNodes);
        for (const n of levelNodes) visitedSoFar.add(n);

        // Find edges that connect the previous level to this frontier.
        const activeForLevel = new Set<string>();
        for (const v of levelNodes) {
          for (const eId of predEdges.get(v) ?? []) {
            activeForLevel.add(eId);
          }
        }

        steps.push({
          stepIndex: stepIndex++,
          title: `BFS from ${s} — level ${level}`,
          description:
            `Discovered nodes at distance ${level} from ${s}: ${levelNodes.join(', ')}. ` +
            `These nodes have ${levelNodes.map((v) => `σ(${s},${v})=${sigma.get(v)}`).join(', ')} shortest-path(s) from ${s}.`,
          nodes: buildNodeSnapshots(
            graph,
            new Map(
              graph.nodes.map((n) => [n.id, sigma.get(n.id) ?? 0]),
            ),
            visitedSoFar,
            frontier,
          ),
          edges: buildEdgeSnapshots(
            graph,
            cumulativeCounts,
            activeForLevel,
            processedEdges,
            Math.max(1, ...cumulativeCounts.values()),
          ),
          algorithmState: {
            currentPairLabel: `BFS from ${s}, level ${level}`,
            sourceNodeId: s,
            frontierNodeIds: levelNodes,
            visitedNodeIds: [...visitedSoFar],
            edgePathCounts: Object.fromEntries(cumulativeCounts),
            edgeScores: Object.fromEntries(
              normaliseEdgeScores(cumulativeCounts),
            ),
            rankedEdges: rankedEdges(cumulativeCounts),
          } satisfies AlgorithmStateSnapshot,
        });
      }

      // ── Back-propagation ──────────────────────────────────────────────────
      // Process nodes in reverse BFS order.
      const delta = new Map<string, number>();
      for (const v of order) delta.set(v, 0);

      const reversedOrder = [...order].reverse();

      for (const w of reversedOrder) {
        if (w === s) continue;

        const activeBackEdges = new Set<string>();
        let deltaIncrease = 0;

        for (const eId of predEdges.get(w) ?? []) {
          const edge = graph.edges.find((e) => e.id === eId)!;
          const v = edge.source;
          const sigmaV = sigma.get(v) ?? 0;
          const sigmaW = sigma.get(w) ?? 1;
          const contribution =
            (sigmaV / sigmaW) * (1 + (delta.get(w) ?? 0));
          delta.set(v, (delta.get(v) ?? 0) + contribution);
          // Add contribution to this edge's running total.
          cumulativeCounts.set(
            eId,
            (cumulativeCounts.get(eId) ?? 0) + contribution,
          );
          activeBackEdges.add(eId);
          processedEdges.add(eId);
          deltaIncrease += contribution;
        }

        if (activeBackEdges.size > 0) {
          const edgeScoreMap = normaliseEdgeScores(cumulativeCounts);
          steps.push({
            stepIndex: stepIndex++,
            title: `Back-prop through ${w} (source ${s})`,
            description:
              `Propagating dependency from ${w} back through its predecessors. ` +
              `Edges ${[...activeBackEdges].join(', ')} receive +${deltaIncrease.toFixed(3)} path credit.`,
            nodes: buildNodeSnapshots(
              graph,
              new Map(graph.nodes.map((n) => [n.id, delta.get(n.id) ?? 0])),
              new Set([w]),
              new Set(),
            ),
            edges: buildEdgeSnapshots(
              graph,
              cumulativeCounts,
              activeBackEdges,
              processedEdges,
              Math.max(1, ...cumulativeCounts.values()),
            ),
            algorithmState: {
              currentPairLabel: `Back-prop from source ${s}, node ${w}`,
              sourceNodeId: s,
              edgePathCounts: Object.fromEntries(cumulativeCounts),
              edgeScores: Object.fromEntries(edgeScoreMap),
              rankedEdges: rankedEdges(edgeScoreMap),
            } satisfies AlgorithmStateSnapshot,
          });
        }
      }
    }

    // ── Final snapshot ────────────────────────────────────────────────────────
    const finalScores = normaliseEdgeScores(cumulativeCounts);
    steps.push({
      stepIndex: stepIndex++,
      title: 'Complete',
      description:
        'All source nodes processed. ' +
        'Edge betweenness scores are now normalised. ' +
        'Wider, brighter edges are the most critical bridges in the network.',
      nodes: buildNodeSnapshots(
        graph,
        new Map(graph.nodes.map((n) => [n.id, 0])),
        new Set(),
        new Set(),
      ),
      edges: buildEdgeSnapshots(
        graph,
        cumulativeCounts,
        new Set(),
        new Set(graph.edges.map((e) => e.id)),
        Math.max(1, ...cumulativeCounts.values()),
      ),
      algorithmState: {
        edgePathCounts: Object.fromEntries(cumulativeCounts),
        edgeScores: Object.fromEntries(finalScores),
        rankedEdges: rankedEdges(finalScores),
      } satisfies AlgorithmStateSnapshot,
    });

    return {
      algorithmId: 'edge-betweenness',
      graphId: graph.id,
      steps,
      finalEdgeScores: Object.fromEntries(finalScores),
      finalNodeScores: {},
    };
  },
};
