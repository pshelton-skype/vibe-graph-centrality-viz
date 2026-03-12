// ─── Graph Schema ────────────────────────────────────────────────────────────
// Edit ONLY this file to swap in a different sample topology.

import type { GraphDefinition } from './models/Graph';

/**
 * Small directed graph: 7 nodes, 10 edges.
 * Topology creates a clear "bridge" edge structure so Edge Betweenness
 * produces visually interesting results even on this tiny graph.
 *
 *   A → B → D → F
 *   A → C → D
 *   B → E → G
 *   C → F
 *   D → G
 */
export const SAMPLE_GRAPH: GraphDefinition = {
  id: 'sample-7',
  label: 'Sample 7-node directed graph',
  directed: true,
  nodes: [
    { id: 'A', label: 'A' },
    { id: 'B', label: 'B' },
    { id: 'C', label: 'C' },
    { id: 'D', label: 'D' },
    { id: 'E', label: 'E' },
    { id: 'F', label: 'F' },
    { id: 'G', label: 'G' },
  ],
  edges: [
    { id: 'AB', source: 'A', target: 'B' },
    { id: 'AC', source: 'A', target: 'C' },
    { id: 'BD', source: 'B', target: 'D' },
    { id: 'BE', source: 'B', target: 'E' },
    { id: 'CD', source: 'C', target: 'D' },
    { id: 'CF', source: 'C', target: 'F' },
    { id: 'DF', source: 'D', target: 'F' },
    { id: 'DG', source: 'D', target: 'G' },
    { id: 'EG', source: 'E', target: 'G' },
    { id: 'FG', source: 'F', target: 'G' },
  ],
};
