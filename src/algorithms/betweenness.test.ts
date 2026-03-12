// ─── Tests: Betweenness Centrality ───────────────────────────────────────────
import { describe, it, expect } from 'vitest';
import { betweennessRunner } from './betweenness';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixture graphs ───────────────────────────────────────────────────────────

/** Directed path: A → B → C. B lies on the only A→C shortest path. */
const PATH_3: GraphDefinition = {
  id: 'path3',
  label: 'Path A→B→C',
  directed: true,
  nodes: [{ id: 'A', label: 'A' }, { id: 'B', label: 'B' }, { id: 'C', label: 'C' }],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'BC', source: 'B', target: 'C' },
  ],
};

/**
 * Classic bottleneck: A→B→D, A→C→D, B→C, C→B. 
 * In a directed setting, B and C are symmetric bridges:
 *   A→B→D passes through B; A→C→D passes through C.
 *   A→B→C→D also works (longer), A→C→B→D also works.
 * Simpler fixture: linear chain A→B→C→D (B & C are bridges).
 */
const CHAIN_4: GraphDefinition = {
  id: 'chain4',
  label: 'Chain A→B→C→D',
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
 * Star: centre A, spokes A→B, A→C, A→D.
 * No node lies on ANY shortest path between two others (all paths are length-1).
 * So betweenness = 0 for all nodes.
 */
const STAR_OUT: GraphDefinition = {
  id: 'starOut',
  label: 'Star A→B,C,D',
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
 * Bridge graph: A→B, B→C, B→D.
 * B is the only intermediary — it lies between A and {C, D}.
 * n=4, denom=(4-1)(4-2)=6.
 * Pairs where B is on shortest path: A→C, A→D → raw count = 2 → normalised = 2/6 ≈ 0.333
 */
const BRIDGE: GraphDefinition = {
  id: 'bridge',
  label: 'Bridge A→B→C,D',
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
    { id: 'BD', source: 'B', target: 'D' },
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

const EPSILON = 1e-9;

function getFinalScore(
  graph: GraphDefinition,
  nodeId: string,
): number {
  const result = betweennessRunner.run(graph);
  return result.finalNodeScores?.[nodeId] ?? 0;
}

function getSteps(graph: GraphDefinition) {
  return betweennessRunner.run(graph).steps;
}

// ─── Metadata ─────────────────────────────────────────────────────────────────

describe('betweennessRunner — metadata', () => {
  it('has correct id and label', () => {
    expect(betweennessRunner.id).toBe('betweenness');
    expect(betweennessRunner.label).toBe('Betweenness Centrality');
  });

  it('supports any graph', () => {
    expect(betweennessRunner.supports(PATH_3)).toBe(true);
    expect(betweennessRunner.supports(CHAIN_4)).toBe(true);
  });
});

// ─── Scores: PATH_3 ───────────────────────────────────────────────────────────

describe('betweennessRunner — PATH_3 (A→B→C)', () => {
  it('B has the highest betweenness score', () => {
    const bScore = getFinalScore(PATH_3, 'B');
    const aScore = getFinalScore(PATH_3, 'A');
    const cScore = getFinalScore(PATH_3, 'C');
    expect(bScore).toBeGreaterThan(aScore);
    expect(bScore).toBeGreaterThan(cScore);
  });

  it('A and C have betweenness score 0', () => {
    // source A: never intermediary; sink C: never intermediary
    const aScore = getFinalScore(PATH_3, 'A');
    const cScore = getFinalScore(PATH_3, 'C');
    expect(aScore).toBeCloseTo(0, 9);
    expect(cScore).toBeCloseTo(0, 9);
  });

  it('B has normalised score 1/(n-1)(n-2) = 1/((3-1)(3-2)) = 0.5', () => {
    // Only one ordered pair (A,C) has B on its shortest path. denom=(3-1)(3-2)=2
    const bScore = getFinalScore(PATH_3, 'B');
    expect(bScore).toBeCloseTo(1 / 2, 9);
  });
});

// ─── Scores: CHAIN_4 ─────────────────────────────────────────────────────────

describe('betweennessRunner — CHAIN_4 (A→B→C→D)', () => {
  /**
   * denom = (4-1)(4-2) = 6
   * Shortest paths and intermediaries:
   *   A→B: none
   *   A→C: B (raw +1)
   *   A→D: B, C (raw +1 each)
   *   B→C: none
   *   B→D: C (raw +1)
   *   C→D: none
   *   (reverse direction: no edges so no paths)
   *
   * Final raw: A=0, B=2, C=2, D=0 → normalised: A=0, B=2/6, C=2/6, D=0
   */
  it('A and D have betweenness score 0', () => {
    expect(getFinalScore(CHAIN_4, 'A')).toBeCloseTo(0, 9);
    expect(getFinalScore(CHAIN_4, 'D')).toBeCloseTo(0, 9);
  });

  it('B has normalised score 2/6 ≈ 0.333', () => {
    expect(getFinalScore(CHAIN_4, 'B')).toBeCloseTo(2 / 6, 9);
  });

  it('C has normalised score 2/6 ≈ 0.333', () => {
    expect(getFinalScore(CHAIN_4, 'C')).toBeCloseTo(2 / 6, 9);
  });

  it('B and C have the same betweenness score', () => {
    expect(getFinalScore(CHAIN_4, 'B')).toBeCloseTo(
      getFinalScore(CHAIN_4, 'C'),
      9,
    );
  });

  it('sum of all scores equals (raw total) / denom', () => {
    const scores = ['A', 'B', 'C', 'D'].map((id) =>
      getFinalScore(CHAIN_4, id),
    );
    const sum = scores.reduce((a, b) => a + b, 0);
    // raw: 0+2+2+0=4; denom=6 → sum=4/6
    expect(sum).toBeCloseTo(4 / 6, 9);
  });
});

// ─── Scores: STAR_OUT ────────────────────────────────────────────────────────

describe('betweennessRunner — STAR_OUT (A→B,C,D)', () => {
  it('all nodes have betweenness score 0', () => {
    // No node can be on a shortest path between any other pair
    for (const id of ['A', 'B', 'C', 'D']) {
      expect(getFinalScore(STAR_OUT, id)).toBeCloseTo(0, 9);
    }
  });
});

// ─── Scores: BRIDGE ──────────────────────────────────────────────────────────

describe('betweennessRunner — BRIDGE (A→B→C,D)', () => {
  /**
   * denom = (4-1)(4-2) = 6
   * Intermediaries: only B, on paths A→C and A→D
   * raw(B) = 2 → normalised = 2/6
   */
  it('A, C, D have betweenness score 0', () => {
    for (const id of ['A', 'C', 'D']) {
      expect(getFinalScore(BRIDGE, id)).toBeCloseTo(0, 9);
    }
  });

  it('B has normalised score 2/6 ≈ 0.333', () => {
    expect(getFinalScore(BRIDGE, 'B')).toBeCloseTo(2 / 6, 9);
  });

  it('B has the highest betweenness score', () => {
    const bScore = getFinalScore(BRIDGE, 'B');
    for (const id of ['A', 'C', 'D']) {
      expect(bScore).toBeGreaterThan(getFinalScore(BRIDGE, id));
    }
  });
});

// ─── Steps structure ──────────────────────────────────────────────────────────

describe('betweennessRunner — step structure', () => {
  it('first step is Initialise', () => {
    const steps = getSteps(PATH_3);
    expect(steps[0].title).toBe('Initialise');
  });

  it('last step is Complete', () => {
    const steps = getSteps(PATH_3);
    expect(steps[steps.length - 1].title).toBe('Complete');
  });

  it('step before Complete is Normalise scores', () => {
    const steps = getSteps(PATH_3);
    expect(steps[steps.length - 2].title).toBe('Normalise scores');
  });

  it('steps have strictly increasing indices', () => {
    const steps = getSteps(CHAIN_4);
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i].stepIndex).toBe(steps[i - 1].stepIndex + 1);
    }
  });

  it('every step includes a snapshot for every node', () => {
    const steps = getSteps(PATH_3);
    for (const step of steps) {
      expect(step.nodes.length).toBe(PATH_3.nodes.length);
    }
  });

  it('every step includes a snapshot for every edge', () => {
    const steps = getSteps(PATH_3);
    for (const step of steps) {
      expect(step.edges.length).toBe(PATH_3.edges.length);
    }
  });

  it('returns an AlgorithmResult with correct algorithmId', () => {
    const result = betweennessRunner.run(PATH_3);
    expect(result.algorithmId).toBe('betweenness');
  });

  it('finalNodeScores contains an entry for every node', () => {
    const result = betweennessRunner.run(CHAIN_4);
    for (const n of CHAIN_4.nodes) {
      expect(result.finalNodeScores).toHaveProperty(n.id);
    }
  });
});
