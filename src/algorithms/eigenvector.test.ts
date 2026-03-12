// ─── Tests: Eigenvector Centrality ───────────────────────────────────────────
import { describe, it, expect } from 'vitest';
import { eigenvectorRunner } from './eigenvector';
import type { GraphDefinition } from '../models/Graph';

// ─── Fixture graphs ───────────────────────────────────────────────────────────

/**
 * Undirected-style symmetric cycle: A↔B↔C↔A (bidirectional edges).
 * By symmetry all nodes must converge to the same score after normalisation.
 */
const SYMMETRIC_CYCLE: GraphDefinition = {
  id: 'symCycle',
  label: 'Symmetric Cycle',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'BA', source: 'B', target: 'A' },
    { id: 'BC', source: 'B', target: 'C' },
    { id: 'CB', source: 'C', target: 'B' },
    { id: 'CA', source: 'C', target: 'A' },
    { id: 'AC', source: 'A', target: 'C' },
  ],
};

/**
 * Hub-and-spoke: B→A, C→A, D→A (A is the hub, all others point to it).
 * After convergence A should score highest: it receives direct in-edges from
 * all other nodes. B, C, D have no in-edges so score → 0 after normalisation.
 */
const STAR_IN: GraphDefinition = {
  id: 'starIn',
  label: 'Star into A',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
  ],
  edges: [
    { id: 'BA', source: 'B', target: 'A' },
    { id: 'CA', source: 'C', target: 'A' },
    { id: 'DA', source: 'D', target: 'A' },
  ],
};

/**
 * Chain A→B→C→D. 
 * Only D has no out-edges; only A has no in-edges.
 * After convergence with normalisation-by-max, A's score → 0 (no in-edges),
 * later nodes accumulate predecessors' scores — D scores highest.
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
 * Two connected components: A↔B  and  C↔D.
 * Scores within each component should converge symmetrically.
 */
const TWO_COMPONENTS: GraphDefinition = {
  id: 'twoComp',
  label: 'Two components',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'BA', source: 'B', target: 'A' },
    { id: 'CD', source: 'C', target: 'D' },
    { id: 'DC', source: 'D', target: 'C' },
  ],
};

// ─── Helper ───────────────────────────────────────────────────────────────────

function finalScore(graph: GraphDefinition, nodeId: string): number {
  const result = eigenvectorRunner.run(graph);
  return result.finalNodeScores?.[nodeId] ?? 0;
}

function steps(graph: GraphDefinition) {
  return eigenvectorRunner.run(graph).steps;
}

// ─── Metadata ─────────────────────────────────────────────────────────────────

describe('eigenvectorRunner — metadata', () => {
  it('has correct id', () => {
    expect(eigenvectorRunner.id).toBe('eigenvector');
  });

  it('has correct label', () => {
    expect(eigenvectorRunner.label).toBe('Eigenvector Centrality');
  });

  it('supports any graph', () => {
    expect(eigenvectorRunner.supports(CHAIN_4)).toBe(true);
  });
});

// ─── SYMMETRIC_CYCLE ─────────────────────────────────────────────────────────

describe('eigenvectorRunner — SYMMETRIC_CYCLE', () => {
  it('all nodes have equal final scores', () => {
    const a = finalScore(SYMMETRIC_CYCLE, 'A');
    const b = finalScore(SYMMETRIC_CYCLE, 'B');
    const c = finalScore(SYMMETRIC_CYCLE, 'C');
    expect(a).toBeCloseTo(b, 4);
    expect(b).toBeCloseTo(c, 4);
  });

  it('scores are normalised to ≤ 1', () => {
    for (const id of ['A', 'B', 'C']) {
      expect(finalScore(SYMMETRIC_CYCLE, id)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
});

// ─── STAR_IN ─────────────────────────────────────────────────────────────────

describe('eigenvectorRunner — STAR_IN (B,C,D → A)', () => {
  it('A scores highest', () => {
    const a = finalScore(STAR_IN, 'A');
    for (const id of ['B', 'C', 'D']) {
      expect(a).toBeGreaterThanOrEqual(finalScore(STAR_IN, id));
    }
  });

  it('B, C, D have score 0 (no in-edges)', () => {
    for (const id of ['B', 'C', 'D']) {
      expect(finalScore(STAR_IN, id)).toBeCloseTo(0, 4);
    }
  });
});

// ─── CHAIN_4 ─────────────────────────────────────────────────────────────────

describe('eigenvectorRunner — CHAIN_4 (A→B→C→D)', () => {
  it('A (no in-edges) converges to score 0', () => {
    expect(finalScore(CHAIN_4, 'A')).toBeCloseTo(0, 4);
  });

  it('D (sink with highest accumulated in-flow) scores highest', () => {
    const d = finalScore(CHAIN_4, 'D');
    for (const id of ['A', 'B', 'C']) {
      expect(d).toBeGreaterThanOrEqual(finalScore(CHAIN_4, id));
    }
  });

});

// ─── TWO_COMPONENTS ──────────────────────────────────────────────────────────

describe('eigenvectorRunner — TWO_COMPONENTS (A↔B, C↔D)', () => {
  it('scores are non-negative', () => {
    for (const id of ['A', 'B', 'C', 'D']) {
      expect(finalScore(TWO_COMPONENTS, id)).toBeGreaterThanOrEqual(0);
    }
  });

  it('A and B have equal scores', () => {
    expect(finalScore(TWO_COMPONENTS, 'A')).toBeCloseTo(
      finalScore(TWO_COMPONENTS, 'B'),
      4,
    );
  });

  it('C and D have equal scores', () => {
    expect(finalScore(TWO_COMPONENTS, 'C')).toBeCloseTo(
      finalScore(TWO_COMPONENTS, 'D'),
      4,
    );
  });
});

// ─── Step structure ───────────────────────────────────────────────────────────

describe('eigenvectorRunner — step structure', () => {
  it('first step title is Initialise', () => {
    expect(steps(CHAIN_4)[0].title).toBe('Initialise');
  });

  it('last step title is Complete', () => {
    const s = steps(CHAIN_4);
    expect(s[s.length - 1].title).toBe('Complete');
  });

  it('stepIndices are strictly increasing from 0', () => {
    const s = steps(CHAIN_4);
    for (let i = 0; i < s.length; i++) {
      expect(s[i].stepIndex).toBe(i);
    }
  });

  it('every step has node snapshots for every node', () => {
    for (const step of steps(CHAIN_4)) {
      expect(step.nodes.length).toBe(CHAIN_4.nodes.length);
    }
  });

  it('every step has edge snapshots for every edge', () => {
    for (const step of steps(CHAIN_4)) {
      expect(step.edges.length).toBe(CHAIN_4.edges.length);
    }
  });

  it('converged step contains the word "converged"', () => {
    // SYMMETRIC_CYCLE should converge
    const s = steps(SYMMETRIC_CYCLE);
    const convergedStep = s.find((st) => st.title.includes('converged'));
    expect(convergedStep).toBeDefined();
  });

  it('result algorithmId is eigenvector', () => {
    expect(eigenvectorRunner.run(CHAIN_4).algorithmId).toBe('eigenvector');
  });

  it('finalNodeScores has entry for every node', () => {
    const result = eigenvectorRunner.run(CHAIN_4);
    for (const n of CHAIN_4.nodes) {
      expect(result.finalNodeScores).toHaveProperty(n.id);
    }
  });
});
