// ─── Katz Centrality — Step-Capturing Runner ─────────────────────────────────
//
// Algorithm (iterative):
//   Initialise all scores to β (baseline, default 1.0).
//   Repeat until convergence (or max iterations):
//     new_score[v] = α * Σ score[u]  for each u→v  +  β
//   Convergence: max absolute change < 1e-6.
//   Safety cap: 100 iterations.
//   Final display scores are normalised by the maximum value.
//
// Key differences from Eigenvector Centrality:
//   • Every node starts with a base score β — no node can reach 0.
//   • α must be < 1/λ_max to guarantee convergence; we default α = 0.1,
//     which is safe for the small graphs used here.
//
// Snapshot granularity:
//   • Init — show uniform baseline scores
//   • Per iteration — updated scores + active in-edges highlighted
//   • Converged / Max-iter notice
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
const ALPHA = 0.1; // attenuation factor
const BETA = 1.0;  // baseline added to every node each iteration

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

export const katzRunner: AlgorithmRunner = {
  id: 'katz',
  label: 'Katz Centrality',
  description:
    `Extends eigenvector centrality for directed graphs by adding a ` +
    `baseline score β=${BETA} to every node each iteration. ` +
    `No node can score zero, making it robust on DAGs and graphs with ` +
    `source nodes that have no in-edges. ` +
    `Attenuation factor α=${ALPHA} ensures convergence.`,

  supports(_graph: GraphDefinition): boolean {
    return true;
  },

  run(graph: GraphDefinition): AlgorithmResult {
    const steps: StepSnapshot[] = [];
    let stepIndex = 0;

    // Precompute in-neighbours
    const inEdgesMap = new Map<string, string[]>(
      graph.nodes.map((n) => [n.id, []]),
    );
    for (const e of graph.edges) {
      inEdgesMap.get(e.target)?.push(e.source);
    }

    // Initialise: every node gets baseline β
    const scores = new Map<string, number>(
      graph.nodes.map((n) => [n.id, BETA]),
    );

    // ── Init ──────────────────────────────────────────────────────────────────
    steps.push({
      stepIndex: stepIndex++,
      title: 'Initialise',
      description:
        `All nodes start with a baseline score β=${BETA}. ` +
        `Each iteration: score[v] = α×(sum of in-neighbours' scores) + β, ` +
        `where α=${ALPHA}. ` +
        `The β term ensures every node retains positive centrality even if it ` +
        `has no in-edges — the key advantage over Eigenvector Centrality.`,
      nodes: nodeSnapshots(graph, scores, new Set()),
      edges: edgeSnapshots(graph, new Set(), new Set()),
      algorithmState: makeState(scores),
    });

    let converged = false;

    for (let iter = 0; iter < MAX_ITER; iter++) {
      const newScores = new Map<string, number>();
      const activeEdgeIds = new Set<string>();

      for (const n of graph.nodes) {
        const neighbours = inEdgesMap.get(n.id) ?? [];
        let sum = 0;
        for (const u of neighbours) {
          sum += scores.get(u) ?? 0;
          const e = graph.edges.find(
            (ed) => ed.source === u && ed.target === n.id,
          );
          if (e) activeEdgeIds.add(e.id);
        }
        newScores.set(n.id, ALPHA * sum + BETA);
      }

      // Convergence check (on raw, un-normalised scores)
      let maxDelta = 0;
      for (const [id, val] of newScores) {
        maxDelta = Math.max(maxDelta, Math.abs(val - (scores.get(id) ?? 0)));
      }

      for (const [id, val] of newScores) {
        scores.set(id, val);
      }

      const highlighted = new Set(
        [...scores.entries()]
          .filter(([, v]) => {
            const maxVal = Math.max(...scores.values());
            return v >= maxVal * 0.8;
          })
          .map(([id]) => id),
      );

      steps.push({
        stepIndex: stepIndex++,
        title: `Iteration ${iter + 1}${maxDelta < CONVERGENCE_TOL ? ' (converged)' : ''}`,
        description:
          maxDelta < CONVERGENCE_TOL
            ? `Scores have converged (max change = ${maxDelta.toExponential(2)}). ` +
              `Every node has a positive score because of the β baseline.`
            : `Iteration ${iter + 1}: score[v] = ${ALPHA}×(in-neighbour sum) + ${BETA}. ` +
              `Max absolute change = ${maxDelta.toExponential(2)}.`,
        nodes: nodeSnapshots(graph, scores, highlighted),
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

    if (!converged) {
      steps.push({
        stepIndex: stepIndex++,
        title: 'Max iterations reached',
        description:
          `Stopped after ${MAX_ITER} iterations without full convergence. ` +
          `Try a smaller α value to speed up convergence.`,
        nodes: nodeSnapshots(graph, scores, new Set()),
        edges: edgeSnapshots(graph, new Set(), new Set()),
        algorithmState: makeState(scores),
      });
    }

    // Normalise for display
    const maxFinal = Math.max(1e-9, ...scores.values());
    const finalScores = new Map(
      [...scores.entries()].map(([id, v]) => [id, v / maxFinal]),
    );

    const ranked = rankedNodes(finalScores);

    steps.push({
      stepIndex: stepIndex++,
      title: 'Complete',
      description:
        `Katz centrality is complete. ` +
        `The most influential node is ${ranked[0]?.id ?? '—'} with a normalised ` +
        `score of ${(ranked[0]?.score ?? 0).toFixed(4)}. ` +
        `Unlike eigenvector centrality, all nodes have a positive score ` +
        `thanks to the β baseline.`,
      nodes: nodeSnapshots(graph, finalScores, new Set()),
      edges: edgeSnapshots(
        graph,
        new Set(),
        new Set(graph.edges.map((e) => e.id)),
      ),
      algorithmState: makeState(finalScores),
    });

    return {
      algorithmId: 'katz',
      graphId: graph.id,
      steps,
      finalEdgeScores: {},
      finalNodeScores: Object.fromEntries(finalScores),
    };
  },
};
