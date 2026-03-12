import { describe, it, expect } from 'vitest';
import { edgeBetweennessRunner } from '../algorithms/edgeBetweenness';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixture A: Diamond graph ─────────────────────────────────────────────────
// A → B → D
// A → C → D
// Both AB,AD and AC,CD should have equal scores.
const DIAMOND: GraphDefinition = {
  id: 'diamond',
  label: 'Diamond',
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
    { id: 'BD', source: 'B', target: 'D' },
    { id: 'CD', source: 'C', target: 'D' },
  ],
};

// ─── Fixture B: Bridge graph ──────────────────────────────────────────────────
// A → B → C → D
// The middle edge B→C is the unique bridge.
const BRIDGE: GraphDefinition = {
  id: 'bridge',
  label: 'Bridge',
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

function finalScores(graph: GraphDefinition): Record<string, number> {
  return edgeBetweennessRunner.run(graph).finalEdgeScores;
}

function topEdge(graph: GraphDefinition): string {
  const scores = finalScores(graph);
  return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('edgeBetweennessRunner', () => {
  describe('supports()', () => {
    it('returns true for all graphs', () => {
      expect(edgeBetweennessRunner.supports(DIAMOND)).toBe(true);
      expect(edgeBetweennessRunner.supports(BRIDGE)).toBe(true);
    });
  });

  describe('result shape', () => {
    it('emits algorithmId "edge-betweenness"', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      expect(result.algorithmId).toBe('edge-betweenness');
    });

    it('produces at least as many steps as nodes + 1 (init + final)', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      expect(result.steps.length).toBeGreaterThanOrEqual(DIAMOND.nodes.length + 1);
    });

    it('step indices are sequential starting at 0', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      result.steps.forEach((s, i) => expect(s.stepIndex).toBe(i));
    });

    it('all edge ids appear in finalEdgeScores', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      for (const e of DIAMOND.edges) {
        expect(result.finalEdgeScores).toHaveProperty(e.id);
      }
    });

    it('all final scores are in [0, 1]', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      for (const score of Object.values(result.finalEdgeScores)) {
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(1);
      }
    });

    it('the highest-score edge has normalised score = 1', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      const max = Math.max(...Object.values(result.finalEdgeScores));
      expect(max).toBeCloseTo(1, 5);
    });
  });

  describe('diamond graph', () => {
    it('AB and AC scores are equal (symmetric shortest paths)', () => {
      const scores = finalScores(DIAMOND);
      expect(scores.AB).toBeCloseTo(scores.AC, 5);
    });

    it('BD and CD scores are equal (symmetric)', () => {
      const scores = finalScores(DIAMOND);
      expect(scores.BD).toBeCloseTo(scores.CD, 5);
    });
  });

  describe('bridge graph', () => {
    it('BC (the bridge) is the top-ranked edge', () => {
      expect(topEdge(BRIDGE)).toBe('BC');
    });

    it('BC score is strictly greater than AB and CD', () => {
      const scores = finalScores(BRIDGE);
      expect(scores.BC).toBeGreaterThan(scores.AB);
      expect(scores.BC).toBeGreaterThan(scores.CD);
    });
  });

  describe('snapshot contents', () => {
    it('every snapshot contains all graph nodes', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      for (const step of result.steps) {
        const ids = step.nodes.map((n) => n.id).sort();
        const expected = DIAMOND.nodes.map((n) => n.id).sort();
        expect(ids).toEqual(expected);
      }
    });

    it('every snapshot contains all graph edges', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      for (const step of result.steps) {
        const ids = step.edges.map((e) => e.id).sort();
        const expected = DIAMOND.edges.map((e) => e.id).sort();
        expect(ids).toEqual(expected);
      }
    });

    it('every snapshot has a non-empty description', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      for (const step of result.steps) {
        expect(step.description.trim().length).toBeGreaterThan(0);
      }
    });

    it('edge scores in snapshots are in [0, 1]', () => {
      const result = edgeBetweennessRunner.run(DIAMOND);
      for (const step of result.steps) {
        for (const e of step.edges) {
          expect(e.score).toBeGreaterThanOrEqual(0);
          expect(e.score).toBeLessThanOrEqual(1 + 1e-9);
        }
      }
    });
  });

  describe('determinism', () => {
    it('produces identical steps on two consecutive runs', () => {
      const r1 = edgeBetweennessRunner.run(BRIDGE);
      const r2 = edgeBetweennessRunner.run(BRIDGE);
      expect(JSON.stringify(r1.steps)).toBe(JSON.stringify(r2.steps));
    });
  });
});
