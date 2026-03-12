// ─── Tests: Katz Centrality ──────────────────────────────────────────────────
import { describe, it, expect } from 'vitest';
import { katzRunner } from './katz';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixture graphs ───────────────────────────────────────────────────────────

/**
 * Path A→B→C. B receives from A; C receives from B.
 * Katz: no node is zero (β baseline). C > B > A expected
 * because each node accumulates predecessor scores.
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
 * Star A→B, A→C, A→D. B, C, D each receive from A.
 * A has no in-edges; B, C, D have one in-edge each.
 * B=C=D (symmetric), all > A in raw score (A only has β).
 */
const STAR_OUT: GraphDefinition = {
  id: 'starOut',
  label: 'Star out from A',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'AC', source: 'A', target: 'C' },
    { id: 'AD', source: 'A', target: 'D' },
  ],
};

/**
 * Isolated node — no edges at all. Should still get β score.
 */
const SINGLE_NODE: GraphDefinition = {
  id: 'single',
  label: 'Single node',
  directed: true,
  nodes: [{ id: 'X', label: 'X' }],
  edges: [],
};

/**
 * Hub graph: B,C,D→A and A→E.
 * A has 3 in-edges (highest raw Katz), E has 1 in-edge from high-scoring A.
 * B,C,D have no in-edges (only β).
 * Expected ranking: A highest raw, then E, then B=C=D.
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

// ─── Helper ───────────────────────────────────────────────────────────────────

function finalScore(graph: GraphDefinition, nodeId: string): number {
  return katzRunner.run(graph).finalNodeScores?.[nodeId] ?? 0;
}

function allSteps(graph: GraphDefinition) {
  return katzRunner.run(graph).steps;
}

// ─── Metadata ─────────────────────────────────────────────────────────────────

describe('katzRunner — metadata', () => {
  it('has id "katz"', () => {
    expect(katzRunner.id).toBe('katz');
  });

  it('has label "Katz Centrality"', () => {
    expect(katzRunner.label).toBe('Katz Centrality');
  });

  it('supports any graph', () => {
    expect(katzRunner.supports(PATH_3)).toBe(true);
    expect(katzRunner.supports(SINGLE_NODE)).toBe(true);
  });
});

// ─── No-zero scores (key Katz property) ──────────────────────────────────────

describe('katzRunner — all scores are positive', () => {
  it('PATH_3: all scores > 0', () => {
    for (const n of PATH_3.nodes) {
      expect(finalScore(PATH_3, n.id)).toBeGreaterThan(0);
    }
  });

  it('STAR_OUT: A (no in-edges) still scores > 0', () => {
    expect(finalScore(STAR_OUT, 'A')).toBeGreaterThan(0);
  });

  it('SINGLE_NODE: isolated node scores > 0', () => {
    expect(finalScore(SINGLE_NODE, 'X')).toBeGreaterThan(0);
  });

  it('HUB: B, C, D (no in-edges) all score > 0', () => {
    for (const id of ['B', 'C', 'D']) {
      expect(finalScore(HUB, id)).toBeGreaterThan(0);
    }
  });
});

// ─── PATH_3 scores ───────────────────────────────────────────────────────────

describe('katzRunner — PATH_3 (A→B→C)', () => {
  it('C scores higher than B (C accumulates B score + β)', () => {
    expect(finalScore(PATH_3, 'C')).toBeGreaterThan(finalScore(PATH_3, 'B'));
  });

  it('B scores higher than A (B accumulates A score + β)', () => {
    expect(finalScore(PATH_3, 'B')).toBeGreaterThan(finalScore(PATH_3, 'A'));
  });
});

// ─── STAR_OUT scores ─────────────────────────────────────────────────────────

describe('katzRunner — STAR_OUT (A→B, A→C, A→D)', () => {
  it('B, C, D score equally (symmetric)', () => {
    const b = finalScore(STAR_OUT, 'B');
    const c = finalScore(STAR_OUT, 'C');
    const d = finalScore(STAR_OUT, 'D');
    expect(b).toBeCloseTo(c, 6);
    expect(c).toBeCloseTo(d, 6);
  });

  it('B scores higher than A (B has in-edge from A)', () => {
    expect(finalScore(STAR_OUT, 'B')).toBeGreaterThan(finalScore(STAR_OUT, 'A'));
  });
});

// ─── HUB scores ──────────────────────────────────────────────────────────────

describe('katzRunner — HUB (B,C,D→A→E)', () => {
  it('A scores highest (3 in-edges)', () => {
    const a = finalScore(HUB, 'A');
    for (const id of ['B', 'C', 'D', 'E']) {
      expect(a).toBeGreaterThan(finalScore(HUB, id));
    }
  });

  it('B, C, D score equally (each has no in-edges; symmetric)', () => {
    const b = finalScore(HUB, 'B');
    const c = finalScore(HUB, 'C');
    const d = finalScore(HUB, 'D');
    expect(b).toBeCloseTo(c, 6);
    expect(c).toBeCloseTo(d, 6);
  });
});

// ─── Step structure ───────────────────────────────────────────────────────────

describe('katzRunner — step structure', () => {
  it('first step is Initialise', () => {
    expect(allSteps(PATH_3)[0].title).toBe('Initialise');
  });

  it('last step is Complete', () => {
    const s = allSteps(PATH_3);
    expect(s[s.length - 1].title).toBe('Complete');
  });

  it('step indices are strictly sequential from 0', () => {
    const s = allSteps(PATH_3);
    for (let i = 0; i < s.length; i++) {
      expect(s[i].stepIndex).toBe(i);
    }
  });

  it('every step contains a node snapshot for every node', () => {
    for (const step of allSteps(PATH_3)) {
      expect(step.nodes.length).toBe(PATH_3.nodes.length);
    }
  });

  it('every step contains an edge snapshot for every edge', () => {
    for (const step of allSteps(PATH_3)) {
      expect(step.edges.length).toBe(PATH_3.edges.length);
    }
  });

  it('at least one iteration step is produced', () => {
    const s = allSteps(PATH_3);
    const iterSteps = s.filter((st) => st.title.startsWith('Iteration'));
    expect(iterSteps.length).toBeGreaterThan(0);
  });

  it('a converged iteration step is produced for PATH_3', () => {
    const s = allSteps(PATH_3);
    const converged = s.find((st) => st.title.includes('converged'));
    expect(converged).toBeDefined();
  });

  it('result algorithmId is "katz"', () => {
    expect(katzRunner.run(PATH_3).algorithmId).toBe('katz');
  });

  it('finalNodeScores contains every node', () => {
    const result = katzRunner.run(HUB);
    for (const n of HUB.nodes) {
      expect(result.finalNodeScores).toHaveProperty(n.id);
    }
  });

  it('all finalNodeScores are in [0, 1] after normalisation', () => {
    const result = katzRunner.run(HUB);
    for (const score of Object.values(result.finalNodeScores ?? {})) {
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});
