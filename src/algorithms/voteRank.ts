// ─── VoteRank — Step-Capturing Runner ────────────────────────────────────────
//
// Algorithm (directed variant):
//   Initialise every node's voting ability to 1.0.
//   Each round:
//     1. Count votes: votes[v] = Σ voting_ability[u]  for each u→v (in-neighbours)
//     2. Elect the node with the most votes (tie-break: lexicographic by id).
//        Stop early if the winning vote total is 0.
//     3. Set voting_ability[elected] = 0.
//     4. Penalise in-neighbours of elected:
//           voting_ability[u] -= 1 / avg_in_degree  (clamped to 0)
//        where avg_in_degree = |edges| / |nodes|.
//   Repeat until every node has been elected or voting power is exhausted.
//
//   Final score: first elected → 1.0, second → (n−1)/n, …, never-elected → 0.
//
// Snapshot granularity:
//   • Init
//   • Per round — vote-counting step (vote totals as node annotations)
//   • Per round — elected announcement + ability reduction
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

// ─── Snapshot builders ────────────────────────────────────────────────────────

function nodeSnapshots(
  graph: GraphDefinition,
  displayScores: Map<string, number>,
  highlighted: Set<string>,
  annotations?: Map<string, string>,
): NodeSnapshot[] {
  const maxScore = Math.max(1e-9, ...displayScores.values());
  return graph.nodes.map((n) => ({
    id: n.id,
    score: (displayScores.get(n.id) ?? 0) / maxScore,
    highlighted: highlighted.has(n.id),
    annotation: annotations?.get(n.id),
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

function rankedByScore(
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
  return { edgeScores: {}, rankedEdges: rankedByScore(scores), ...extra };
}

// ─── Runner ───────────────────────────────────────────────────────────────────

export const voteRankRunner: AlgorithmRunner = {
  id: 'voterank',
  label: 'VoteRank',
  description:
    'Elects influential spreaders one by one via iterative voting. ' +
    'Each node votes for its out-neighbours; after a node is elected, its ' +
    'in-neighbours lose voting weight, preventing the selection of ' +
    'tightly-clustered nodes. Produces a ranked list of independent spreaders.',

  supports(_graph: GraphDefinition): boolean {
    return true;
  },

  run(graph: GraphDefinition): AlgorithmResult {
    const steps: StepSnapshot[] = [];
    let stepIndex = 0;
    const n = graph.nodes.length;

    // Build adjacency
    const inNeighbours = new Map<string, string[]>(
      graph.nodes.map((nd) => [nd.id, []]),
    );
    for (const e of graph.edges) {
      inNeighbours.get(e.target)?.push(e.source);
    }

    const avgInDegree =
      n > 0 ? graph.edges.length / n : 1;
    const penalty = avgInDegree > 0 ? 1 / avgInDegree : 1;

    const votingAbility = new Map<string, number>(
      graph.nodes.map((nd) => [nd.id, 1.0]),
    );

    // Election order → final score
    const electionRank = new Map<string, number>(); // id → 0‑indexed position
    const electedOrder: string[] = [];

    // Display scores during run: use voting ability as proxy
    const abilityAnnotations = (): Map<string, string> =>
      new Map(
        [...votingAbility.entries()].map(([id, v]) => [
          id,
          `w=${v.toFixed(2)}`,
        ]),
      );

    // ── Init ──────────────────────────────────────────────────────────────────
    steps.push({
      stepIndex: stepIndex++,
      title: 'Initialise',
      description:
        `All ${n} nodes start with voting ability w=1.0. ` +
        `Each round, nodes cast votes for their out-neighbours weighted by w. ` +
        `The highest-voted node is elected as a spreader, its voting ability ` +
        `drops to 0, and its in-neighbours are penalised by 1/avg_in_degree ` +
        `(≈${penalty.toFixed(3)}) to discourage selecting tightly-clustered nodes.`,
      nodes: nodeSnapshots(graph, votingAbility, new Set(), abilityAnnotations()),
      edges: edgeSnapshots(graph, new Set(), new Set()),
      algorithmState: makeState(votingAbility),
    });

    for (let round = 0; round < n; round++) {
      // ── Count votes ─────────────────────────────────────────────────────────
      const votes = new Map<string, number>();
      const activeEdgeIds = new Set<string>();

      for (const nd of graph.nodes) {
        const v = nd.id;
        let total = 0;
        for (const u of inNeighbours.get(v) ?? []) {
          total += votingAbility.get(u) ?? 0;
          const e = graph.edges.find(
            (ed) => ed.source === u && ed.target === v,
          );
          if (e && (votingAbility.get(u) ?? 0) > 0) activeEdgeIds.add(e.id);
        }
        votes.set(v, total);
      }

      const voteAnnotations = new Map<string, string>(
        [...votes.entries()].map(([id, v]) => [id, `v=${v.toFixed(2)}`]),
      );

      steps.push({
        stepIndex: stepIndex++,
        title: `Count votes — round ${round + 1}`,
        description:
          `Round ${round + 1}: each node tallies the voting abilities of its ` +
          `in-neighbours. ` +
          (activeEdgeIds.size > 0
            ? `Active voting edges are highlighted.`
            : `No voting edges remain — algorithm complete.`),
        nodes: nodeSnapshots(graph, votingAbility, new Set(), voteAnnotations),
        edges: edgeSnapshots(graph, activeEdgeIds, new Set()),
        algorithmState: makeState(votingAbility, {
          currentPairLabel: `Round ${round + 1} — vote counting`,
        }),
      });

      // Find winner (highest votes, tie-break lexicographic)
      const sortedNodes = [...votes.entries()].sort(
        (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
      );
      const [winnerId, winnerVotes] = sortedNodes[0] ?? ['', 0];

      if (winnerVotes <= 0) break;

      // ── Elect ────────────────────────────────────────────────────────────────
      electedOrder.push(winnerId);
      electionRank.set(winnerId, electedOrder.length - 1);
      votingAbility.set(winnerId, 0);

      // Penalise in-neighbours
      const penalisedEdges = new Set<string>();
      for (const u of inNeighbours.get(winnerId) ?? []) {
        const newAbility =
          Math.max(0, (votingAbility.get(u) ?? 0) - penalty);
        votingAbility.set(u, newAbility);
        const e = graph.edges.find(
          (ed) => ed.source === u && ed.target === winnerId,
        );
        if (e) penalisedEdges.add(e.id);
      }

      const electAnnotations = new Map<string, string>(
        [...votingAbility.entries()].map(([id, v]) => [
          id,
          id === winnerId
            ? `#${electedOrder.length}`
            : `w=${v.toFixed(2)}`,
        ]),
      );

      steps.push({
        stepIndex: stepIndex++,
        title: `Elected: ${winnerId} (round ${round + 1})`,
        description:
          `Node ${winnerId} wins round ${round + 1} with ${winnerVotes.toFixed(2)} votes. ` +
          `It is elected as spreader #${electedOrder.length}. ` +
          `Its voting ability drops to 0 and its in-neighbours are penalised ` +
          `by ${penalty.toFixed(3)}.`,
        nodes: nodeSnapshots(
          graph,
          votingAbility,
          new Set([winnerId]),
          electAnnotations,
        ),
        edges: edgeSnapshots(graph, penalisedEdges, new Set()),
        algorithmState: makeState(votingAbility, {
          currentPairLabel: `Elected: ${winnerId} (#${electedOrder.length})`,
          visitedNodeIds: [...electedOrder],
        }),
      });
    }

    // ── Compute final scores (rank-based, normalised) ─────────────────────────
    const finalScores = new Map<string, number>(
      graph.nodes.map((nd) => [nd.id, 0]),
    );
    for (const [id, rank] of electionRank) {
      // First elected → score 1.0; each subsequent → decreasing by 1/n
      finalScores.set(id, (electedOrder.length - rank) / electedOrder.length);
    }

    const ranked = rankedByScore(finalScores);

    steps.push({
      stepIndex: stepIndex++,
      title: 'Complete',
      description:
        `VoteRank is complete. ${electedOrder.length} spreader(s) elected in order: ` +
        `${electedOrder.join(' → ')}. ` +
        `Node ${ranked[0]?.id ?? '—'} was elected first and ranks highest. ` +
        `The elected nodes form a set of independent, high-influence spreaders ` +
        `spread across different regions of the graph.`,
      nodes: nodeSnapshots(graph, finalScores, new Set(electedOrder)),
      edges: edgeSnapshots(
        graph,
        new Set(),
        new Set(graph.edges.map((e) => e.id)),
      ),
      algorithmState: makeState(finalScores),
    });

    return {
      algorithmId: 'voterank',
      graphId: graph.id,
      steps,
      finalEdgeScores: {},
      finalNodeScores: Object.fromEntries(finalScores),
    };
  },
};
