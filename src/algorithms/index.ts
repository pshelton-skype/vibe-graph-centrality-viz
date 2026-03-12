// ─── Algorithm Registry ───────────────────────────────────────────────────────
// Add new algorithms here — no other file needs to change.

import { edgeBetweennessRunner } from './edgeBetweenness';
import type { AlgorithmRunner } from '../models/Snapshot';

export const ALGORITHM_REGISTRY: AlgorithmRunner[] = [
  edgeBetweennessRunner,
  // Future: add more runners here e.g. pageRankRunner, betweennessRunner, …
];

export function getRunner(id: string): AlgorithmRunner | undefined {
  return ALGORITHM_REGISTRY.find((r) => r.id === id);
}
