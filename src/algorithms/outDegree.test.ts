import { describe, it, expect } from 'vitest';
import { outDegreeRunner } from '../algorithms/outDegree';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixture A: Star-out graph ────────────────────────────────────────────────
// A points to B, C, D. A is the clear winner.
// E → A (incoming to A — must not affect A's out-degree)
const STAR_OUT: GraphDefinition = {
  id: 'star-out',
  label: 'Star-out',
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
    { id: 'EA', source: 'E', target: 'A' }, // incoming — must not count toward A's out-degree
  ],
};

// ─── Fixture B: Chain graph ───────────────────────────────────────────────────
// A → B → C → D
// Each node has out-degree 1 except D (0); scores should reflect that.
const CHAIN: GraphDefinition = {
  id: 'chain',
  label: 'Chain',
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

// ─── Fixture C: Full star-out (max out-degree) ────────────────────────────────
// 3-node graph where A points to every other node → score = 1.0
const FULL_STAR: GraphDefinition = {
  id: 'full-star-out',
  label: 'Full Star Out',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'AC', source: 'A', target: 'C' },
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function finalNodeScores(graph: GraphDefinition): Record<string, number> {
  return outDegreeRunner.run(graph).finalNodeScores;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('outDegreeRunner', () => {
  describe('supports()', () => {
    it('returns true for all graph types', () => {
      expect(outDegreeRunner.supports(STAR_OUT)).toBe(true);
      expect(outDegreeRunner.supports(CHAIN)).toBe(true);
    });
  });

  describe('result shape', () => {
    it('emits algorithmId "out-degree"', () => {
      expect(outDegreeRunner.run(STAR_OUT).algorithmId).toBe('out-degree');
    });

    it('all node ids appear in finalNodeScores', () => {
      const scores = finalNodeScores(STAR_OUT);
      for (const n of STAR_OUT.nodes) {
        expect(scores).toHaveProperty(n.id);
      }
    });

    it('all final scores are in [0, 1]', () => {
      for (const score of Object.values(finalNodeScores(STAR_OUT))) {
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(1);
      }
    });

    it('the highest-score node has normalised score = 1 when it points to all other nodes', () => {
      const max = Math.max(...Object.values(finalNodeScores(FULL_STAR)));
      expect(max).toBeCloseTo(1, 5);
    });

    it('step indices are sequential starting at 0', () => {
      const result = outDegreeRunner.run(STAR_OUT);
      result.steps.forEach((s, i) => expect(s.stepIndex).toBe(i));
    });

    it('every snapshot contains all graph nodes', () => {
      const result = outDegreeRunner.run(STAR_OUT);
      for (const step of result.steps) {
        const ids = step.nodes.map((n) => n.id).sort();
        expect(ids).toEqual(STAR_OUT.nodes.map((n) => n.id).sort());
      }
    });

    it('every snapshot contains all graph edges', () => {
      const result = outDegreeRunner.run(STAR_OUT);
      for (const step of result.steps) {
        const ids = step.edges.map((e) => e.id).sort();
        expect(ids).toEqual(STAR_OUT.edges.map((e) => e.id).sort());
      }
    });
  });

  describe('star-out graph', () => {
    it('node A has the highest score', () => {
      const scores = finalNodeScores(STAR_OUT);
      const topNode = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
      expect(topNode).toBe('A');
    });

    it('node A score = 3/4 = 0.75 (3 out-edges, n-1=4)', () => {
      expect(finalNodeScores(STAR_OUT).A).toBeCloseTo(3 / 4, 5);
    });

    it('incoming edge EA does not increase A out-degree', () => {
      expect(finalNodeScores(STAR_OUT).A).toBeCloseTo(3 / 4, 5);
    });

    it('nodes B, C, D have out-degree score 0 (no outgoing edges)', () => {
      const scores = finalNodeScores(STAR_OUT);
      expect(scores.B).toBeCloseTo(0, 5);
      expect(scores.C).toBeCloseTo(0, 5);
      expect(scores.D).toBeCloseTo(0, 5);
    });

    it('node E has out-degree score 1/4 (one outgoing edge EA, n-1=4)', () => {
      // EA goes from E to A, so E has out-degree 1.
      expect(finalNodeScores(STAR_OUT).E).toBeCloseTo(1 / 4, 5);
    });
  });

  describe('chain graph', () => {
    it('node D has out-degree 0', () => {
      expect(finalNodeScores(CHAIN).D).toBeCloseTo(0, 5);
    });

    it('A, B, C each have out-degree 1 so equal scores', () => {
      const scores = finalNodeScores(CHAIN);
      expect(scores.A).toBeCloseTo(scores.B, 5);
      expect(scores.B).toBeCloseTo(scores.C, 5);
    });

    it('A, B, C each score 1/(n-1) = 1/3', () => {
      expect(finalNodeScores(CHAIN).A).toBeCloseTo(1 / 3, 5);
    });
  });

  describe('determinism', () => {
    it('produces identical steps on two consecutive runs', () => {
      const r1 = outDegreeRunner.run(CHAIN);
      const r2 = outDegreeRunner.run(CHAIN);
      expect(JSON.stringify(r1.steps)).toBe(JSON.stringify(r2.steps));
    });
  });
});
