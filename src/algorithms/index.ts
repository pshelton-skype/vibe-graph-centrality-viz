// ─── Algorithm Registry ───────────────────────────────────────────────────────
// Add new algorithms here — no other file needs to change.

import { edgeBetweennessRunner } from './edgeBetweenness';
import { inDegreeRunner } from './inDegree';
import { outDegreeRunner } from './outDegree';
import { betweennessRunner } from './betweenness';
import type { AlgorithmRunner } from '../models/Snapshot';

export const ALGORITHM_REGISTRY: AlgorithmRunner[] = [
  edgeBetweennessRunner,
  inDegreeRunner,
  outDegreeRunner,
  betweennessRunner,
  // Future: add more runners here e.g. eigenvectorRunner, pageRankRunner, …
];

export function getRunner(id: string): AlgorithmRunner | undefined {
  return ALGORITHM_REGISTRY.find((r) => r.id === id);
}
