// ─── Eigenvector Centrality — Step-Capturing Runner ──────────────────────────
//
// Algorithm (Power Iteration):
//   Initialise all scores to 1.0.
//   Repeat until convergence (or max iterations):
//     new_score[v] = Σ score[u]  for each u that has an edge u→v
//     Normalise the new scores by the largest value.
//   Return the final normalised scores.
//
// Note: For directed graphs, convergence is only guaranteed when the graph has
// a strongly-connected component that spans all nodes. On DAGs the scores may
// collapse to a subset of sink nodes after normalisation. We still run the
// algorithm faithfully and let the scores show this behaviour — it is
// educationally informative and matches the description in algorithms.md
// ("not ideal for directed graphs").
//
// Convergence test: max absolute change across all node scores < 1e-6.
// Safety cap: 100 iterations.
//
// Snapshot granularity:
//   • Init
//   • Per iteration: show updated scores and which edges contributed
//   • Converged / Max-iterations-reached
//   • Complete

import type { GraphDefinition } from '../models/Graph';
import type {
  AlgorithmResult,
  AlgorithmRunner,
  AlgorithmStateSnapshot,
  EdgeSnapshot,
  NodeSnapshot,
  StepSnapshot,
} from '../models/Snapshot';

const MAX_ITER = 100;
const CONVERGENCE_TOL = 1e-6;

// ─── Snapshot builders ────────────────────────────────────────────────────────

function nodeSnapshots(
  graph: GraphDefinition,
  scores: Map<string, number>,
  highlighted: Set<string>,
): NodeSnapshot[] {
  const maxScore = Math.max(1e-9, ...scores.values());
  return graph.nodes.map((n) => ({
    id: n.id,
    score: (scores.get(n.id) ?? 0) / maxScore,
    highlighted: highlighted.has(n.id),
  }));
}

function edgeSnapshots(
  graph: GraphDefinition,
  activeIds: Set<string>,
  visitedIds: Set<string>,
): EdgeSnapshot[] {
  return graph.edges.map((e) => ({
    id: e.id,
    score: 0,
    active: activeIds.has(e.id),
    visited: visitedIds.has(e.id),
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

function makeState(
  scores: Map<string, number>,
  extra: Partial<AlgorithmStateSnapshot> = {},
): AlgorithmStateSnapshot {
  return {
    edgeScores: {},
    rankedEdges: rankedNodes(scores),
    ...extra,
  };
}

// ─── Runner ───────────────────────────────────────────────────────────────────

export const eigenvectorRunner: AlgorithmRunner = {
  id: 'eigenvector',
  label: 'Eigenvector Centrality',
  description:
    'Scores each node by the sum of its neighbours\u2019 scores, applied ' +
    'recursively. A node connected to many well-connected nodes scores high. ' +
    'Note: not ideal for directed graphs — use Katz or PageRank instead.',

  supports(_graph: GraphDefinition): boolean {
    return true;
  },

  run(graph: GraphDefinition): AlgorithmResult {
    const steps: StepSnapshot[] = [];
    let stepIndex = 0;

    // Adjacency: for each node v, inNeighbours[v] = nodes u with edge u→v
    const inEdges = new Map<string, string[]>(
      graph.nodes.map((n) => [n.id, []]),
    );
    for (const e of graph.edges) {
      inEdges.get(e.target)?.push(e.source);
    }

    // Initial uniform scores
    const scores = new Map<string, number>(
      graph.nodes.map((n) => [n.id, 1.0]),
    );

    // ── Init ──────────────────────────────────────────────────────────────────
    steps.push({
      stepIndex: stepIndex++,
      title: 'Initialise',
      description:
        'All node scores start at 1. Each iteration replaces a node\'s score ' +
        'with the sum of its in-neighbours\' scores, then the whole vector is ' +
        'normalised by the maximum value. This "power iteration" converges to ' +
        'the principal eigenvector of the adjacency matrix.',
      nodes: nodeSnapshots(graph, scores, new Set()),
      edges: edgeSnapshots(graph, new Set(), new Set()),
      algorithmState: makeState(scores),
    });

    let converged = false;

    for (let iter = 0; iter < MAX_ITER; iter++) {
      const newScores = new Map<string, number>();
      const activeEdgeIds = new Set<string>();

      for (const n of graph.nodes) {
        const neighbours = inEdges.get(n.id) ?? [];
        let sum = 0;
        for (const u of neighbours) {
          sum += scores.get(u) ?? 0;
          const e = graph.edges.find(
            (ed) => ed.source === u && ed.target === n.id,
          );
          if (e) activeEdgeIds.add(e.id);
        }
        newScores.set(n.id, sum);
      }

      // Normalise by max (avoid division by zero on isolated graphs)
      const maxVal = Math.max(1e-9, ...newScores.values());
      for (const [id, val] of newScores) {
        newScores.set(id, val / maxVal);
      }

      // Convergence check
      let maxDelta = 0;
      for (const [id, val] of newScores) {
        maxDelta = Math.max(maxDelta, Math.abs(val - (scores.get(id) ?? 0)));
      }

      // Update scores
      for (const [id, val] of newScores) {
        scores.set(id, val);
      }

      const highlightedNodes = new Set(
        [...scores.entries()]
          .filter(([, v]) => v > 0.5)
          .map(([id]) => id),
      );

      steps.push({
        stepIndex: stepIndex++,
        title: `Iteration ${iter + 1}${maxDelta < CONVERGENCE_TOL ? ' (converged)' : ''}`,
        description:
          maxDelta < CONVERGENCE_TOL
            ? `Scores have converged (max change = ${maxDelta.toExponential(2)}). ` +
              `Power iteration has found the principal eigenvector.`
            : `Iteration ${iter + 1}: each node's score is updated to the sum of its ` +
              `in-neighbours' scores, then normalised. Max change this round: ` +
              `${maxDelta.toExponential(2)}.`,
        nodes: nodeSnapshots(graph, scores, highlightedNodes),
        edges: edgeSnapshots(graph, activeEdgeIds, new Set()),
        algorithmState: makeState(scores, {
          currentPairLabel: `Iteration ${iter + 1} — max Δ = ${maxDelta.toExponential(2)}`,
        }),
      });

      if (maxDelta < CONVERGENCE_TOL) {
        converged = true;
        break;
      }
    }

    // ── Converged / Max-iter notice ───────────────────────────────────────────
    if (!converged) {
      steps.push({
        stepIndex: stepIndex++,
        title: 'Max iterations reached',
        description:
          `Stopped after ${MAX_ITER} iterations. ` +
          `The scores may not have fully converged — this often happens with ` +
          `directed acyclic graphs where the true eigenvector is ill-defined.`,
        nodes: nodeSnapshots(graph, scores, new Set()),
        edges: edgeSnapshots(graph, new Set(), new Set()),
        algorithmState: makeState(scores),
      });
    }

    // ── Complete ──────────────────────────────────────────────────────────────
    const finalScores = new Map(scores);
    const ranked = rankedNodes(finalScores);

    steps.push({
      stepIndex: stepIndex++,
      title: 'Complete',
      description:
        `Eigenvector centrality is complete. ` +
        `The most influential node is ${ranked[0]?.id ?? '—'} with a normalised ` +
        `score of ${(ranked[0]?.score ?? 0).toFixed(4)}. ` +
        `Its high score reflects both its direct connections and the influence ` +
        `of the nodes connected to it.`,
      nodes: nodeSnapshots(graph, finalScores, new Set()),
      edges: edgeSnapshots(
        graph,
        new Set(),
        new Set(graph.edges.map((e) => e.id)),
      ),
      algorithmState: makeState(finalScores),
    });

    return {
      algorithmId: 'eigenvector',
      graphId: graph.id,
      steps,
      finalEdgeScores: {},
      finalNodeScores: Object.fromEntries(finalScores),
    };
  },
};
