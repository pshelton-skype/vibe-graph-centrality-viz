// ─── PageRank — Step-Capturing Runner ────────────────────────────────────────
//
// Algorithm (iterative, damping-factor formulation):
//   Initialise all scores to 1/n.
//   Repeat until convergence (or max iterations):
//     new_score[v] = (1 - d) / n  +  d * Σ  score[u] / out_degree(u)
//                                      u→v
//   where d = 0.85 (damping factor) and n = number of nodes.
//
// Dangling nodes (out-degree 0) distribute their score equally to all nodes
// to avoid rank sinks: dangling_sum = Σ score[u] for u with out_degree=0.
//   new_score[v] += d * dangling_sum / n
//
// Convergence: max absolute change < 1e-6. Safety cap: 100 iterations.
//
// Final display scores are normalised by the maximum value.
//
// Snapshot granularity:
//   • Init — uniform 1/n scores
//   • Per iteration — updated scores, active in-edges highlighted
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
const DAMPING = 0.85;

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
  return { edgeScores: {}, rankedEdges: rankedNodes(scores), ...extra };
}

// ─── Runner ───────────────────────────────────────────────────────────────────

export const pageRankRunner: AlgorithmRunner = {
  id: 'pagerank',
  label: 'PageRank',
  description:
    `Extends Katz centrality by normalising each node's contribution by its ` +
    `out-degree, so highly-connected nodes distribute influence more evenly. ` +
    `Damping factor d=${DAMPING} models a random surfer who follows links with ` +
    `probability ${DAMPING} and teleports randomly with probability ${1 - DAMPING}.`,

  supports(_graph: GraphDefinition): boolean {
    return true;
  },

  run(graph: GraphDefinition): AlgorithmResult {
    const steps: StepSnapshot[] = [];
    let stepIndex = 0;
    const n = graph.nodes.length;

    // Precompute adjacency
    const outDegree = new Map<string, number>(
      graph.nodes.map((nd) => [nd.id, 0]),
    );
    const inNeighbours = new Map<string, string[]>(
      graph.nodes.map((nd) => [nd.id, []]),
    );
    for (const e of graph.edges) {
      outDegree.set(e.source, (outDegree.get(e.source) ?? 0) + 1);
      inNeighbours.get(e.target)?.push(e.source);
    }

    // Initial uniform distribution
    const scores = new Map<string, number>(
      graph.nodes.map((nd) => [nd.id, 1 / n]),
    );

    // ── Init ──────────────────────────────────────────────────────────────────
    steps.push({
      stepIndex: stepIndex++,
      title: 'Initialise',
      description:
        `All ${n} nodes start with equal score 1/${n} ≈ ${(1 / n).toFixed(4)}. ` +
        `Each iteration: score[v] = (1−d)/n + d×Σ score[u]/out_degree(u) for each u→v. ` +
        `Damping d=${DAMPING} represents the probability of following a link; ` +
        `with probability ${1 - DAMPING} the surfer teleports to a random node.`,
      nodes: nodeSnapshots(graph, scores, new Set()),
      edges: edgeSnapshots(graph, new Set(), new Set()),
      algorithmState: makeState(scores),
    });

    let converged = false;

    for (let iter = 0; iter < MAX_ITER; iter++) {
      // Dangling-node mass: nodes with out-degree 0 share their rank uniformly
      let danglingSum = 0;
      for (const [id, score] of scores) {
        if ((outDegree.get(id) ?? 0) === 0) danglingSum += score;
      }

      const newScores = new Map<string, number>();
      const activeEdgeIds = new Set<string>();

      for (const nd of graph.nodes) {
        const v = nd.id;
        const neighbours = inNeighbours.get(v) ?? [];
        let linkSum = 0;

        for (const u of neighbours) {
          const deg = outDegree.get(u) ?? 1;
          linkSum += (scores.get(u) ?? 0) / deg;
          const e = graph.edges.find(
            (ed) => ed.source === u && ed.target === v,
          );
          if (e) activeEdgeIds.add(e.id);
        }

        newScores.set(
          v,
          (1 - DAMPING) / n + DAMPING * (linkSum + danglingSum / n),
        );
      }

      // Convergence check
      let maxDelta = 0;
      for (const [id, val] of newScores) {
        maxDelta = Math.max(maxDelta, Math.abs(val - (scores.get(id) ?? 0)));
      }

      for (const [id, val] of newScores) scores.set(id, val);

      const maxVal = Math.max(...scores.values());
      const highlighted = new Set(
        [...scores.entries()]
          .filter(([, v]) => v >= maxVal * 0.8)
          .map(([id]) => id),
      );

      steps.push({
        stepIndex: stepIndex++,
        title: `Iteration ${iter + 1}${maxDelta < CONVERGENCE_TOL ? ' (converged)' : ''}`,
        description:
          maxDelta < CONVERGENCE_TOL
            ? `Scores have converged (max change = ${maxDelta.toExponential(2)}). ` +
              `The distribution sums to ≈1, representing a stationary ` +
              `random-walk probability over the graph.`
            : `Iteration ${iter + 1}: each node collects weighted rank from ` +
              `in-neighbours divided by their out-degree. ` +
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
        description: `Stopped after ${MAX_ITER} iterations without full convergence.`,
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
        `PageRank is complete. ` +
        `The highest-ranked node is ${ranked[0]?.id ?? '—'} with a normalised ` +
        `score of ${(ranked[0]?.score ?? 0).toFixed(4)}. ` +
        `Unlike Katz centrality, a node with many out-edges spreads its ` +
        `influence thinly — quality of links matters more than quantity.`,
      nodes: nodeSnapshots(graph, finalScores, new Set()),
      edges: edgeSnapshots(
        graph,
        new Set(),
        new Set(graph.edges.map((e) => e.id)),
      ),
      algorithmState: makeState(finalScores),
    });

    return {
      algorithmId: 'pagerank',
      graphId: graph.id,
      steps,
      finalEdgeScores: {},
      finalNodeScores: Object.fromEntries(finalScores),
    };
  },
};
