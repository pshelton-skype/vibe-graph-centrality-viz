import { describe, it, expect } from 'vitest';
import { inDegreeRunner } from '../algorithms/inDegree';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixture A: Star-in graph ─────────────────────────────────────────────────
// B, C, D all point to A. A is the clear winner.
// A → E (outgoing from A, should not affect A's in-degree)
const STAR_IN: GraphDefinition = {
  id: 'star-in',
  label: 'Star-in',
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
    { id: 'AE', source: 'A', target: 'E' }, // outgoing — must not count toward A's in-degree
  ],
};

// ─── Fixture C: Full star-in (max in-degree) ──────────────────────────────────
// 3-node graph where A receives an edge from every other node → score = 1.0
const FULL_STAR: GraphDefinition = {
  id: 'full-star',
  label: 'Full Star',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
  ],
  edges: [
    { id: 'BA', source: 'B', target: 'A' },
    { id: 'CA', source: 'C', target: 'A' },
  ],
};

// ─── Fixture B: Chain graph ───────────────────────────────────────────────────
// A → B → C → D
// Each node has in-degree 1 except A (0) and the scores should reflect that.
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

function finalNodeScores(graph: GraphDefinition): Record<string, number> {
  return inDegreeRunner.run(graph).finalNodeScores;
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('inDegreeRunner', () => {
  describe('supports()', () => {
    it('returns true for all graph types', () => {
      expect(inDegreeRunner.supports(STAR_IN)).toBe(true);
      expect(inDegreeRunner.supports(CHAIN)).toBe(true);
    });
  });

  describe('result shape', () => {
    it('emits algorithmId "in-degree"', () => {
      expect(inDegreeRunner.run(STAR_IN).algorithmId).toBe('in-degree');
    });

    it('all node ids appear in finalNodeScores', () => {
      const scores = finalNodeScores(STAR_IN);
      for (const n of STAR_IN.nodes) {
        expect(scores).toHaveProperty(n.id);
      }
    });

    it('all final scores are in [0, 1]', () => {
      for (const score of Object.values(finalNodeScores(STAR_IN))) {
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(1);
      }
    });

    it('the highest-score node has normalised score = 1 when it receives all possible incoming edges', () => {
      const max = Math.max(...Object.values(finalNodeScores(FULL_STAR)));
      expect(max).toBeCloseTo(1, 5);
    });

    it('step indices are sequential starting at 0', () => {
      const result = inDegreeRunner.run(STAR_IN);
      result.steps.forEach((s, i) => expect(s.stepIndex).toBe(i));
    });

    it('every snapshot contains all graph nodes', () => {
      const result = inDegreeRunner.run(STAR_IN);
      for (const step of result.steps) {
        const ids = step.nodes.map((n) => n.id).sort();
        expect(ids).toEqual(STAR_IN.nodes.map((n) => n.id).sort());
      }
    });

    it('every snapshot contains all graph edges', () => {
      const result = inDegreeRunner.run(STAR_IN);
      for (const step of result.steps) {
        const ids = step.edges.map((e) => e.id).sort();
        expect(ids).toEqual(STAR_IN.edges.map((e) => e.id).sort());
      }
    });
  });

  describe('star-in graph', () => {
    it('node A has the highest score', () => {
      const scores = finalNodeScores(STAR_IN);
      const topNode = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
      expect(topNode).toBe('A');
    });

    it('node A score = 3/4 = 0.75 (3 in-edges, n-1=4)', () => {
      expect(finalNodeScores(STAR_IN).A).toBeCloseTo(3 / 4, 5);
    });

    it('outgoing edge AE does not increase A in-degree', () => {
      // A's in-degree should remain 3, not inflate due to its outgoing edge.
      expect(finalNodeScores(STAR_IN).A).toBeCloseTo(3 / 4, 5);
    });

    it('nodes B, C, D have in-degree score 0 (no incoming edges for them)', () => {
      const scores = finalNodeScores(STAR_IN);
      expect(scores.B).toBeCloseTo(0, 5);
      expect(scores.C).toBeCloseTo(0, 5);
      expect(scores.D).toBeCloseTo(0, 5);
    });
  });

  describe('chain graph', () => {
    it('node A has in-degree 0', () => {
      expect(finalNodeScores(CHAIN).A).toBeCloseTo(0, 5);
    });

    it('B, C, D each have in-degree 1 so equal scores', () => {
      const scores = finalNodeScores(CHAIN);
      expect(scores.B).toBeCloseTo(scores.C, 5);
      expect(scores.C).toBeCloseTo(scores.D, 5);
    });

    it('B, C, D each score 1/(n-1) = 1/3', () => {
      const scores = finalNodeScores(CHAIN);
      expect(scores.B).toBeCloseTo(1 / 3, 5);
    });
  });

  describe('determinism', () => {
    it('produces identical steps on two consecutive runs', () => {
      const r1 = inDegreeRunner.run(CHAIN);
      const r2 = inDegreeRunner.run(CHAIN);
      expect(JSON.stringify(r1.steps)).toBe(JSON.stringify(r2.steps));
    });
  });
});
