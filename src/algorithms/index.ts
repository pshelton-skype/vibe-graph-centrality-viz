// ─── Algorithm Registry ───────────────────────────────────────────────────────
// Add new algorithms here — no other file needs to change.

import { edgeBetweennessRunner } from './edgeBetweenness';
import { inDegreeRunner } from './inDegree';
import { outDegreeRunner } from './outDegree';
import { betweennessRunner } from './betweenness';
import { eigenvectorRunner } from './eigenvector';
import { katzRunner } from './katz';
import { pageRankRunner } from './pageRank';
import { voteRankRunner } from './voteRank';
import type { AlgorithmRunner } from '../models/Snapshot';

export const ALGORITHM_REGISTRY: AlgorithmRunner[] = [
  edgeBetweennessRunner,
  inDegreeRunner,
  outDegreeRunner,
  betweennessRunner,
  eigenvectorRunner,
  katzRunner,
  pageRankRunner,
  voteRankRunner,
];

export function getRunner(id: string): AlgorithmRunner | undefined {
  return ALGORITHM_REGISTRY.find((r) => r.id === id);
}
