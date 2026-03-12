// ─── Betweenness Centrality (Node) — Step-Capturing Runner ───────────────────
//
// Algorithm (Brandes, 2001 — directed, unweighted):
//   For each source node s:
//     1. BFS to compute sigma(s,v) (# shortest paths s→v) and dist(s,v).
//     2. Back-propagate dependency δ(s,v) onto each predecessor node.
//     3. Accumulate δ into each node's betweenness score.
//   Normalise by (n-1)(n-2) — the number of ordered pairs excluding s.
//
// Snapshot granularity:
//   • Init
//   • Per source: announce BFS start
//   • Per BFS level: show frontier expansion with σ counts annotated on nodes
//   • Per back-prop node: show which node is receiving credit and from whom
//   • Final normalise + complete
//
// Node visualisation: colour intensity ∝ cumulative betweenness score so far.
// Edge visualisation: highlight edges on shortest paths during back-prop.

import type { GraphDefinition } from '../models/Graph';
import type {
  AlgorithmResult,
  AlgorithmRunner,
  AlgorithmStateSnapshot,
  EdgeSnapshot,
  NodeSnapshot,
  StepSnapshot,
} from '../models/Snapshot';

// ─── BFS internals ────────────────────────────────────────────────────────────

interface BfsResult {
  sigma: Map<string, number>;
  dist: Map<string, number>;
  /** pred[v] = node ids u such that (u,v) is on a shortest path from s */
  predNodes: Map<string, string[]>;
  order: string[];
}

function bfs(source: string, graph: GraphDefinition): BfsResult {
  const sigma = new Map<string, number>();
  const dist = new Map<string, number>();
  const predNodes = new Map<string, string[]>();
  const order: string[] = [];

  for (const n of graph.nodes) {
    sigma.set(n.id, 0);
    dist.set(n.id, -1);
    predNodes.set(n.id, []);
  }

  sigma.set(source, 1);
  dist.set(source, 0);
  const queue: string[] = [source];

  while (queue.length > 0) {
    const v = queue.shift()!;
    order.push(v);

    const outEdges = graph.edges
      .filter((e) => e.source === v)
      .sort((a, b) => a.id.localeCompare(b.id));

    for (const edge of outEdges) {
      const w = edge.target;
      if (dist.get(w) === -1) {
        dist.set(w, dist.get(v)! + 1);
        queue.push(w);
      }
      if (dist.get(w) === dist.get(v)! + 1) {
        sigma.set(w, sigma.get(w)! + sigma.get(v)!);
        predNodes.get(w)!.push(v);
      }
    }
  }

  return { sigma, dist, predNodes, order };
}

// ─── Snapshot factories ───────────────────────────────────────────────────────

function buildNodeSnapshots(
  graph: GraphDefinition,
  scores: Map<string, number>,
  maxScore: number,
  highlightedIds: Set<string>,
  sigmaAnnotations?: Map<string, number>,
): NodeSnapshot[] {
  return graph.nodes.map((n) => ({
    id: n.id,
    score: maxScore > 0 ? (scores.get(n.id) ?? 0) / maxScore : 0,
    highlighted: highlightedIds.has(n.id),
    annotation: sigmaAnnotations
      ? sigmaAnnotations.get(n.id)
        ? `σ=${sigmaAnnotations.get(n.id)}`
        : undefined
      : undefined,
  }));
}

function buildEdgeSnapshots(
  graph: GraphDefinition,
  activeEdgeIds: Set<string>,
  visitedEdgeIds: Set<string>,
): EdgeSnapshot[] {
  return graph.edges.map((e) => ({
    id: e.id,
    score: 0,
    active: activeEdgeIds.has(e.id),
    visited: visitedEdgeIds.has(e.id),
    pathCount: 0,
  }));
}

function rankedNodes(
  scores: Map<string, number>,
): Array<{ id: string; score: number }> {
  return [...scores.entries()]
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);
}

// ─── Main runner ──────────────────────────────────────────────────────────────

export const betweennessRunner: AlgorithmRunner = {
  id: 'betweenness',
  label: 'Betweenness Centrality',
  description:
    'Scores each node by how often it lies on the shortest path between every ' +
    'other pair of nodes. High-score nodes are critical intermediaries.',

  supports(_graph: GraphDefinition): boolean {
    return true;
  },

  run(graph: GraphDefinition): AlgorithmResult {
    const n = graph.nodes.length;
    // Normalisation denominator for directed graph: (n-1)(n-2)
    const normDenom = Math.max(1, (n - 1) * (n - 2));

    const cumScores = new Map<string, number>(
      graph.nodes.map((nd) => [nd.id, 0]),
    );

    const steps: StepSnapshot[] = [];
    let stepIndex = 0;

    const visitedEdges = new Set<string>();

    const makeState = (
      extra: Partial<AlgorithmStateSnapshot> = {},
    ): AlgorithmStateSnapshot => ({
      edgeScores: Object.fromEntries(graph.edges.map((e) => [e.id, 0])),
      rankedEdges: rankedNodes(cumScores),
      ...extra,
    });

    // ── Init ──────────────────────────────────────────────────────────────────
    steps.push({
      stepIndex: stepIndex++,
      title: 'Initialise',
      description:
        `Betweenness centrality counts how many shortest paths between all ` +
        `pairs of nodes pass through each node. ` +
        `Scores are normalised by ${normDenom} = (n−1)(n−2). All scores start at 0.`,
      nodes: buildNodeSnapshots(graph, cumScores, 1, new Set()),
      edges: buildEdgeSnapshots(graph, new Set(), new Set()),
      algorithmState: makeState(),
    });

    const sortedNodes = [...graph.nodes].sort((a, b) =>
      a.id.localeCompare(b.id),
    );

    for (const sourceNode of sortedNodes) {
      const s = sourceNode.id;

      // ── Announce BFS source ───────────────────────────────────────────────
      steps.push({
        stepIndex: stepIndex++,
        title: `BFS from source ${s}`,
        description:
          `Starting BFS from node ${s}. We will count all shortest paths ` +
          `from ${s} to every other reachable node, then back-propagate ` +
          `dependency credit onto intermediate nodes.`,
        nodes: buildNodeSnapshots(graph, cumScores, Math.max(1, ...cumScores.values()), new Set([s])),
        edges: buildEdgeSnapshots(graph, new Set(), visitedEdges),
        algorithmState: makeState({
          currentPairLabel: `BFS source: ${s}`,
          sourceNodeId: s,
          frontierNodeIds: [s],
        }),
      });

      const { sigma, dist, predNodes, order } = bfs(s, graph);

      // ── BFS level snapshots ───────────────────────────────────────────────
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
        if (level === 0) continue;
        for (const v of levelNodes) visitedSoFar.add(v);
        const frontier = new Set(levelNodes);

        // Active edges: predecessor → frontier node
        const activeForLevel = new Set<string>();
        for (const v of levelNodes) {
          for (const u of predNodes.get(v) ?? []) {
            const e = graph.edges.find(
              (ed) => ed.source === u && ed.target === v,
            );
            if (e) activeForLevel.add(e.id);
          }
        }

        steps.push({
          stepIndex: stepIndex++,
          title: `BFS from ${s} — level ${level}`,
          description:
            `Discovered nodes at distance ${level} from ${s}: ${levelNodes.join(', ')}. ` +
            `Shortest-path counts (σ): ${levelNodes
              .map((v) => `σ(${s},${v})=${sigma.get(v)}`)
              .join(', ')}.`,
          nodes: buildNodeSnapshots(
            graph,
            cumScores,
            Math.max(1, ...cumScores.values()),
            visitedSoFar,
            sigma,
          ),
          edges: buildEdgeSnapshots(graph, activeForLevel, visitedEdges),
          algorithmState: makeState({
            currentPairLabel: `BFS from ${s}, level ${level}`,
            sourceNodeId: s,
            frontierNodeIds: levelNodes,
            visitedNodeIds: [...visitedSoFar],
          }),
        });
      }

      // ── Back-propagation ──────────────────────────────────────────────────
      const delta = new Map<string, number>(
        graph.nodes.map((nd) => [nd.id, 0]),
      );

      for (const w of [...order].reverse()) {
        if (w === s) continue;

        const activeBackEdges = new Set<string>();
        for (const v of predNodes.get(w) ?? []) {
          const sigV = sigma.get(v) ?? 0;
          const sigW = sigma.get(w) ?? 1;
          const coeff = (sigV / sigW) * (1 + delta.get(w)!);
          delta.set(v, delta.get(v)! + coeff);

          const e = graph.edges.find(
            (ed) => ed.source === v && ed.target === w,
          );
          if (e) {
            activeBackEdges.add(e.id);
            visitedEdges.add(e.id);
          }
        }

        if (w !== s) {
          cumScores.set(w, cumScores.get(w)! + delta.get(w)!);
        }

        if (activeBackEdges.size > 0) {
          const maxSoFar = Math.max(1, ...cumScores.values());
          steps.push({
            stepIndex: stepIndex++,
            title: `Back-prop through ${w} (source ${s})`,
            description:
              `Propagating dependency from ${w} back to its predecessors: ` +
              `${[...predNodes.get(w) ?? []].join(', ')}. ` +
              `Node ${w}'s cumulative betweenness score is now ` +
              `${cumScores.get(w)!.toFixed(3)}.`,
            nodes: buildNodeSnapshots(
              graph,
              cumScores,
              maxSoFar,
              new Set([w]),
            ),
            edges: buildEdgeSnapshots(graph, activeBackEdges, visitedEdges),
            algorithmState: makeState({
              currentPairLabel: `Back-prop from source ${s}, node ${w}`,
              sourceNodeId: s,
              visitedNodeIds: [...visitedSoFar],
              rankedEdges: rankedNodes(cumScores),
            }),
          });
        }
      }
    }

    // ── Normalise ─────────────────────────────────────────────────────────────
    const finalScores = new Map<string, number>(
      [...cumScores.entries()].map(([id, raw]) => [id, raw / normDenom]),
    );
    const maxFinal = Math.max(1, ...finalScores.values());

    steps.push({
      stepIndex: stepIndex++,
      title: 'Normalise scores',
      description:
        `Raw betweenness counts are divided by ${normDenom} = (n−1)(n−2), ` +
        `the total number of ordered pairs (excluding the node itself). ` +
        `Scores now represent the fraction of all shortest paths that pass through each node.`,
      nodes: buildNodeSnapshots(graph, finalScores, maxFinal, new Set()),
      edges: buildEdgeSnapshots(graph, new Set(), visitedEdges),
      algorithmState: {
        edgeScores: Object.fromEntries(graph.edges.map((e) => [e.id, 0])),
        rankedEdges: rankedNodes(finalScores),
      },
    });

    // ── Complete ──────────────────────────────────────────────────────────────
    const ranked = rankedNodes(finalScores);
    steps.push({
      stepIndex: stepIndex++,
      title: 'Complete',
      description:
        `Betweenness centrality is complete. ` +
        `The most central node is ${ranked[0]?.id ?? '—'} with a score of ` +
        `${(ranked[0]?.score ?? 0).toFixed(4)} — it lies on ` +
        `${((ranked[0]?.score ?? 0) * 100).toFixed(1)}% of all shortest paths.`,
      nodes: buildNodeSnapshots(graph, finalScores, maxFinal, new Set()),
      edges: buildEdgeSnapshots(
        graph,
        new Set(),
        new Set(graph.edges.map((e) => e.id)),
      ),
      algorithmState: {
        edgeScores: Object.fromEntries(graph.edges.map((e) => [e.id, 0])),
        rankedEdges: ranked,
      },
    });

    return {
      algorithmId: 'betweenness',
      graphId: graph.id,
      steps,
      finalEdgeScores: {},
      finalNodeScores: Object.fromEntries(finalScores),
    };
  },
};
