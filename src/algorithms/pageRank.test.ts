// ─── Tests: PageRank ─────────────────────────────────────────────────────────
import { describe, it, expect } from 'vitest';
import { pageRankRunner } from './pageRank';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

/**
 * Simple path A→B→C.
 * C is a dangling sink — it receives rank from B without passing any on.
 * Expected final ranking: C highest, then B, then A.
 */
const PATH_3: GraphDefinition = {
  id: 'path3',
  label: 'Path A→B→C',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'BC', source: 'B', target: 'C' },
  ],
};

/**
 * Symmetric cycle A→B→C→A.
 * All nodes are equivalent; after convergence scores must be equal.
 */
const CYCLE_3: GraphDefinition = {
  id: 'cycle3',
  label: 'Cycle A→B→C→A',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'BC', source: 'B', target: 'C' },
    { id: 'CA', source: 'C', target: 'A' },
  ],
};

/**
 * Hub: B→A, C→A, D→A, A→E.
 * A receives from 3 nodes — high rank.
 * E receives only from A, but A's rank is high.
 * B, C, D are sources (no in-edges) — low rank.
 */
const HUB: GraphDefinition = {
  id: 'hub',
  label: 'Hub',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
    { id: 'E', label: 'E' },
  ],
  edges: [
    { id: 'BA', source: 'B', target: 'A' },
    { id: 'CA', source: 'C', target: 'A' },
    { id: 'DA', source: 'D', target: 'A' },
    { id: 'AE', source: 'A', target: 'E' },
  ],
};

/**
 * PageRank vs Katz difference: node X has many out-edges (spreads rank thinly),
 * node Y has few out-edges.
 *
 *   A→X, B→X, C→X   (X has 3 in-edges, out-degree 2: X→P, X→Q)
 *   A→Y              (Y has 1 in-edge,  out-degree 0: dangling)
 *
 * Katz would rank X highest (most in-edges).
 * PageRank penalises X for having 2 out-edges — Y may rank similarly to X
 * even with fewer in-edges, depending on how rank flows.
 * We only assert: X > lowest-ranked source nodes.
 */
const THIN_SPREAD: GraphDefinition = {
  id: 'thinSpread',
  label: 'Thin spread',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'X', label: 'X' },
    { id: 'Y', label: 'Y' },
    { id: 'P', label: 'P' },
    { id: 'Q', label: 'Q' },
  ],
  edges: [
    { id: 'AX', source: 'A', target: 'X' },
    { id: 'BX', source: 'B', target: 'X' },
    { id: 'CX', source: 'C', target: 'X' },
    { id: 'AY', source: 'A', target: 'Y' },
    { id: 'XP', source: 'X', target: 'P' },
    { id: 'XQ', source: 'X', target: 'Q' },
  ],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function score(graph: GraphDefinition, id: string): number {
  return pageRankRunner.run(graph).finalNodeScores?.[id] ?? 0;
}

function steps(graph: GraphDefinition) {
  return pageRankRunner.run(graph).steps;
}

// ─── Metadata ────────────────────────────────────────────────────────────────

describe('pageRankRunner — metadata', () => {
  it('has id "pagerank"', () => {
    expect(pageRankRunner.id).toBe('pagerank');
  });

  it('has label "PageRank"', () => {
    expect(pageRankRunner.label).toBe('PageRank');
  });

  it('supports any graph', () => {
    expect(pageRankRunner.supports(PATH_3)).toBe(true);
  });
});

// ─── All scores are positive ─────────────────────────────────────────────────

describe('pageRankRunner — all scores positive', () => {
  it('PATH_3: all nodes > 0', () => {
    for (const n of PATH_3.nodes) {
      expect(score(PATH_3, n.id)).toBeGreaterThan(0);
    }
  });

  it('HUB: source nodes B, C, D still > 0', () => {
    for (const id of ['B', 'C', 'D']) {
      expect(score(HUB, id)).toBeGreaterThan(0);
    }
  });
});

// ─── CYCLE_3 ─────────────────────────────────────────────────────────────────

describe('pageRankRunner — CYCLE_3 (A→B→C→A)', () => {
  it('all three nodes have equal score (symmetric)', () => {
    const a = score(CYCLE_3, 'A');
    const b = score(CYCLE_3, 'B');
    const c = score(CYCLE_3, 'C');
    expect(a).toBeCloseTo(b, 4);
    expect(b).toBeCloseTo(c, 4);
  });

  it('all scores normalise to 1.0 (tied maximum)', () => {
    for (const id of ['A', 'B', 'C']) {
      expect(score(CYCLE_3, id)).toBeCloseTo(1.0, 4);
    }
  });
});

// ─── HUB ─────────────────────────────────────────────────────────────────────

describe('pageRankRunner — HUB (B,C,D→A→E)', () => {
  it('E scores highest (dangling sink absorbs all of A\'s rank)', () => {
    // PageRank penalises A for having only one out-edge to the dangling node E.
    // E collects A's full rank and, as a dangling node, its mass is
    // redistributed back — making E the top-ranked node.
    const e = score(HUB, 'E');
    for (const id of ['A', 'B', 'C', 'D']) {
      expect(e).toBeGreaterThan(score(HUB, id));
    }
  });

  it('A scores higher than source nodes B, C, D', () => {
    const a = score(HUB, 'A');
    for (const id of ['B', 'C', 'D']) {
      expect(a).toBeGreaterThan(score(HUB, id));
    }
  });

  it('B, C, D are equal (symmetric sources)', () => {
    expect(score(HUB, 'B')).toBeCloseTo(score(HUB, 'C'), 6);
    expect(score(HUB, 'C')).toBeCloseTo(score(HUB, 'D'), 6);
  });
});

// ─── PATH_3 ──────────────────────────────────────────────────────────────────

describe('pageRankRunner — PATH_3 (A→B→C)', () => {
  it('C scores higher than A (C absorbs rank without passing it on)', () => {
    expect(score(PATH_3, 'C')).toBeGreaterThan(score(PATH_3, 'A'));
  });

  it('B scores higher than A', () => {
    expect(score(PATH_3, 'B')).toBeGreaterThan(score(PATH_3, 'A'));
  });
});

// ─── THIN_SPREAD ─────────────────────────────────────────────────────────────

describe('pageRankRunner — THIN_SPREAD', () => {
  it('X (3 in-edges) scores higher than source nodes A, B, C', () => {
    const x = score(THIN_SPREAD, 'X');
    for (const id of ['A', 'B', 'C']) {
      expect(x).toBeGreaterThan(score(THIN_SPREAD, id));
    }
  });

  it('downstream P and Q have positive score (receive from X)', () => {
    expect(score(THIN_SPREAD, 'P')).toBeGreaterThan(0);
    expect(score(THIN_SPREAD, 'Q')).toBeGreaterThan(0);
  });

  it('P and Q have equal score (symmetric destinations)', () => {
    expect(score(THIN_SPREAD, 'P')).toBeCloseTo(score(THIN_SPREAD, 'Q'), 6);
  });
});

// ─── Step structure ───────────────────────────────────────────────────────────

describe('pageRankRunner — step structure', () => {
  it('first step is Initialise', () => {
    expect(steps(PATH_3)[0].title).toBe('Initialise');
  });

  it('last step is Complete', () => {
    const s = steps(PATH_3);
    expect(s[s.length - 1].title).toBe('Complete');
  });

  it('step indices are sequential from 0', () => {
    const s = steps(PATH_3);
    for (let i = 0; i < s.length; i++) {
      expect(s[i].stepIndex).toBe(i);
    }
  });

  it('every step has a node snapshot for every node', () => {
    for (const step of steps(PATH_3)) {
      expect(step.nodes.length).toBe(PATH_3.nodes.length);
    }
  });

  it('every step has an edge snapshot for every edge', () => {
    for (const step of steps(PATH_3)) {
      expect(step.edges.length).toBe(PATH_3.edges.length);
    }
  });

  it('a converged iteration step is produced', () => {
    const converged = steps(CYCLE_3).find((s) => s.title.includes('converged'));
    expect(converged).toBeDefined();
  });

  it('result algorithmId is "pagerank"', () => {
    expect(pageRankRunner.run(PATH_3).algorithmId).toBe('pagerank');
  });

  it('finalNodeScores contains every node', () => {
    const result = pageRankRunner.run(HUB);
    for (const n of HUB.nodes) {
      expect(result.finalNodeScores).toHaveProperty(n.id);
    }
  });

  it('all finalNodeScores are in [0, 1]', () => {
    const result = pageRankRunner.run(HUB);
    for (const v of Object.values(result.finalNodeScores ?? {})) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});
