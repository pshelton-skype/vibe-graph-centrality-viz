// ─── Tests: VoteRank ─────────────────────────────────────────────────────────
import { describe, it, expect } from 'vitest';
import { voteRankRunner } from './voteRank';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

/**
 * Path A→B→C→D.
 * avg_in_degree = 3 edges / 4 nodes = 0.75 → penalty = 1/0.75 ≈ 1.333
 *
 * Round 1 votes: A=0, B=1 (from A), C=1 (from B), D=1 (from C).
 * Tie between B, C, D — lexicographic winner: B.
 * After electing B: voting_ability[A] reduced. A's new ability = max(0, 1−1.333)=0.
 *
 * Round 2 votes: A=0 (ability 0), B=0 (elected), C=0 (from A=0), D=1 (from C still=1).
 * Winner: D.
 * ...
 * First-elected = B, so B has highest score.
 */
const PATH_4: GraphDefinition = {
  id: 'path4',
  label: 'Path A→B→C→D',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'BC', source: 'B', target: 'C' },
    { id: 'CD', source: 'C', target: 'D' },
  ],
};

/**
 * Hub: A→B, A→C, A→D, A→E.
 * avg_in_degree = 4/5 = 0.8 → penalty = 1/0.8 = 1.25.
 * Votes Round 1: B=C=D=E=1 (each gets 1 from A), A=0.
 * All tied; lexicographic: B elected first.
 * After electing B: A penalised (A→B): A's ability = max(0,1−1.25)=0.
 * Round 2: all remaining (C,D,E) get 0 votes (A's ability=0). Stop.
 * Only B is elected (first). Results: B=1.0, rest=0.
 */
const STAR_OUT: GraphDefinition = {
  id: 'starOut',
  label: 'Star A→B,C,D,E',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
    { id: 'E', label: 'E' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'AC', source: 'A', target: 'C' },
    { id: 'AD', source: 'A', target: 'D' },
    { id: 'AE', source: 'A', target: 'E' },
  ],
};

/**
 * Two separate chains: A→B and C→D.
 * avg_in_degree = 2/4 = 0.5 → penalty = 2.
 * Round 1: B gets 1 vote (A), D gets 1 vote (C). Tied — lex: B elected.
 * After: A penalised (max(0,1−2)=0).
 * Round 2: D gets 1 vote (C, still ability=1). D elected.
 * Election order: B, D. B > D in score.
 */
const TWO_CHAINS: GraphDefinition = {
  id: 'twoChains',
  label: 'Two chains',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'CD', source: 'C', target: 'D' },
  ],
};

/**
 * Single isolated node (no edges).
 * No votes possible — nothing gets elected, all scores = 0.
 */
const SINGLE: GraphDefinition = {
  id: 'single',
  label: 'Single node',
  directed: true,
  nodes: [{ id: 'X', label: 'X' }],
  edges: [],
};

// ─── Helper ───────────────────────────────────────────────────────────────────

function score(graph: GraphDefinition, id: string): number {
  return voteRankRunner.run(graph).finalNodeScores?.[id] ?? 0;
}

function allSteps(graph: GraphDefinition) {
  return voteRankRunner.run(graph).steps;
}

// ─── Metadata ────────────────────────────────────────────────────────────────

describe('voteRankRunner — metadata', () => {
  it('has id "voterank"', () => {
    expect(voteRankRunner.id).toBe('voterank');
  });

  it('has label "VoteRank"', () => {
    expect(voteRankRunner.label).toBe('VoteRank');
  });

  it('supports any graph', () => {
    expect(voteRankRunner.supports(PATH_4)).toBe(true);
    expect(voteRankRunner.supports(SINGLE)).toBe(true);
  });
});

// ─── STAR_OUT scores ──────────────────────────────────────────────────────────

describe('voteRankRunner — STAR_OUT (A→B,C,D,E)', () => {
  it('B is elected first (lexicographic tiebreak)', () => {
    expect(score(STAR_OUT, 'B')).toBeCloseTo(1.0, 6);
  });

  it('A is never elected (no in-edges → zero votes)', () => {
    expect(score(STAR_OUT, 'A')).toBeCloseTo(0, 6);
  });

  it('C, D, E also have score 0 (penalty drains A after round 1)', () => {
    for (const id of ['C', 'D', 'E']) {
      expect(score(STAR_OUT, id)).toBeCloseTo(0, 6);
    }
  });
});

// ─── TWO_CHAINS scores ───────────────────────────────────────────────────────

describe('voteRankRunner — TWO_CHAINS (A→B, C→D)', () => {
  it('B and D are both elected', () => {
    expect(score(TWO_CHAINS, 'B')).toBeGreaterThan(0);
    expect(score(TWO_CHAINS, 'D')).toBeGreaterThan(0);
  });

  it('B scores higher than D (elected first by lexicographic tiebreak)', () => {
    expect(score(TWO_CHAINS, 'B')).toBeGreaterThan(score(TWO_CHAINS, 'D'));
  });

  it('A and C are never elected (no in-edges)', () => {
    expect(score(TWO_CHAINS, 'A')).toBeCloseTo(0, 6);
    expect(score(TWO_CHAINS, 'C')).toBeCloseTo(0, 6);
  });
});

// ─── SINGLE node ─────────────────────────────────────────────────────────────

describe('voteRankRunner — SINGLE (isolated node)', () => {
  it('isolated node gets score 0 (no votes possible)', () => {
    expect(score(SINGLE, 'X')).toBeCloseTo(0, 6);
  });
});

// ─── PATH_4 scores ───────────────────────────────────────────────────────────

describe('voteRankRunner — PATH_4 (A→B→C→D)', () => {
  it('B has the highest score (elected first)', () => {
    const b = score(PATH_4, 'B');
    for (const id of ['A', 'C', 'D']) {
      expect(b).toBeGreaterThanOrEqual(score(PATH_4, id));
    }
  });

  it('A has score 0 (no in-edges, never elected)', () => {
    expect(score(PATH_4, 'A')).toBeCloseTo(0, 6);
  });
});

// ─── Step structure ───────────────────────────────────────────────────────────

describe('voteRankRunner — step structure', () => {
  it('first step is Initialise', () => {
    expect(allSteps(PATH_4)[0].title).toBe('Initialise');
  });

  it('last step is Complete', () => {
    const s = allSteps(PATH_4);
    expect(s[s.length - 1].title).toBe('Complete');
  });

  it('step indices are sequential from 0', () => {
    const s = allSteps(PATH_4);
    for (let i = 0; i < s.length; i++) {
      expect(s[i].stepIndex).toBe(i);
    }
  });

  it('every step has a node snapshot for every node', () => {
    for (const step of allSteps(TWO_CHAINS)) {
      expect(step.nodes.length).toBe(TWO_CHAINS.nodes.length);
    }
  });

  it('every step has an edge snapshot for every edge', () => {
    for (const step of allSteps(TWO_CHAINS)) {
      expect(step.edges.length).toBe(TWO_CHAINS.edges.length);
    }
  });

  it('at least one "Elected" step is produced for TWO_CHAINS', () => {
    const elected = allSteps(TWO_CHAINS).filter((s) =>
      s.title.startsWith('Elected:'),
    );
    expect(elected.length).toBeGreaterThan(0);
  });

  it('at least one vote-counting step is produced for TWO_CHAINS', () => {
    const counting = allSteps(TWO_CHAINS).filter((s) =>
      s.title.startsWith('Count votes'),
    );
    expect(counting.length).toBeGreaterThan(0);
  });

  it('result algorithmId is "voterank"', () => {
    expect(voteRankRunner.run(PATH_4).algorithmId).toBe('voterank');
  });

  it('finalNodeScores contains every node', () => {
    const result = voteRankRunner.run(STAR_OUT);
    for (const n of STAR_OUT.nodes) {
      expect(result.finalNodeScores).toHaveProperty(n.id);
    }
  });

  it('all finalNodeScores are in [0, 1]', () => {
    for (const v of Object.values(
      voteRankRunner.run(STAR_OUT).finalNodeScores ?? {},
    )) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});
