import { create } from 'zustand';
import type { GraphDefinition } from '../models/Graph';
import type { AlgorithmResult, StepSnapshot } from '../models/Snapshot';
import { ALGORITHM_REGISTRY, getRunner } from '../algorithms';
import { SAMPLE_GRAPH } from '../sampleGraph';

interface AppState {
  // ── Data ────────────────────────────────────────────────────────────────────
  graph: GraphDefinition;
  selectedAlgorithmId: string;
  result: AlgorithmResult | null;

  // ── Playback ─────────────────────────────────────────────────────────────────
  currentStep: number;
  isPlaying: boolean;
  playbackSpeed: number; // ms per step

  // ── Derived (read) ────────────────────────────────────────────────────────────
  currentSnapshot: () => StepSnapshot | null;
  maxStep: () => number;
  availableAlgorithms: () => typeof ALGORITHM_REGISTRY;

  // ── Actions ───────────────────────────────────────────────────────────────────
  selectAlgorithm: (id: string) => void;
  setStep: (step: number) => void;
  stepForward: () => void;
  stepBack: () => void;
  setPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (ms: number) => void;
  reset: () => void;
  loadGraph: (g: GraphDefinition) => void;
}

export const useAppStore = create<AppState>((set, get) => {
  // Compute result for a given algorithm + graph.
  function computeResult(
    algorithmId: string,
    graph: GraphDefinition,
  ): AlgorithmResult | null {
    const runner = getRunner(algorithmId);
    if (!runner || !runner.supports(graph)) return null;
    return runner.run(graph);
  }

  const initialAlgorithmId = ALGORITHM_REGISTRY[0]?.id ?? '';
  const initialResult = computeResult(initialAlgorithmId, SAMPLE_GRAPH);

  return {
    graph: SAMPLE_GRAPH,
    selectedAlgorithmId: initialAlgorithmId,
    result: initialResult,
    currentStep: 0,
    isPlaying: false,
    playbackSpeed: 800,

    currentSnapshot() {
      const { result, currentStep } = get();
      return result?.steps[currentStep] ?? null;
    },

    maxStep() {
      return Math.max(0, (get().result?.steps.length ?? 1) - 1);
    },

    availableAlgorithms() {
      const { graph } = get();
      return ALGORITHM_REGISTRY.filter((r) => r.supports(graph));
    },

    selectAlgorithm(id) {
      const { graph } = get();
      const result = computeResult(id, graph);
      set({ selectedAlgorithmId: id, result, currentStep: 0, isPlaying: false });
    },

    setStep(step) {
      const max = get().maxStep();
      set({ currentStep: Math.max(0, Math.min(step, max)) });
    },

    stepForward() {
      const { currentStep, maxStep } = get();
      const max = maxStep();
      if (currentStep < max) {
        set({ currentStep: currentStep + 1 });
      } else {
        set({ isPlaying: false });
      }
    },

    stepBack() {
      const { currentStep } = get();
      if (currentStep > 0) set({ currentStep: currentStep - 1 });
    },

    setPlaying(playing) {
      set({ isPlaying: playing });
    },

    setPlaybackSpeed(ms) {
      set({ playbackSpeed: ms });
    },

    reset() {
      set({ currentStep: 0, isPlaying: false });
    },

    loadGraph(g) {
      const { selectedAlgorithmId } = get();
      const result = computeResult(selectedAlgorithmId, g);
      set({ graph: g, result, currentStep: 0, isPlaying: false });
    },
  };
});
