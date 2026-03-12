import { useEffect, useRef, useCallback } from 'react';
import Slider from 'rc-slider';
import 'rc-slider/assets/index.css';
import { useAppStore } from '../store';
import styles from './Timeline.module.css';

const SPEED_OPTIONS = [
  { label: '0.5×', ms: 1600 },
  { label: '1×', ms: 800 },
  { label: '2×', ms: 400 },
  { label: '4×', ms: 200 },
];

export function Timeline() {
  const {
    currentStep,
    maxStep,
    isPlaying,
    playbackSpeed,
    setStep,
    stepForward,
    stepBack,
    setPlaying,
    setPlaybackSpeed,
    reset,
  } = useAppStore();

  const max = maxStep();
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Playback timer ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(() => {
        useAppStore.getState().stepForward();
      }, playbackSpeed);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isPlaying, playbackSpeed]);

  // ── Keyboard shortcuts ──────────────────────────────────────────────────────
  const handleKey = useCallback(
    (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stepForward(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepBack(); }
      if (e.key === ' ') { e.preventDefault(); setPlaying(!isPlaying); }
    },
    [isPlaying, setPlaying, stepForward, stepBack],
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [handleKey]);

  return (
    <div className={styles.container}>
      {/* Transport buttons */}
      <div className={styles.controls}>
        <button
          className={styles.btn}
          onClick={reset}
          aria-label="Reset to first step"
          title="Reset (Home)"
        >
          ⏮
        </button>
        <button
          className={styles.btn}
          onClick={stepBack}
          disabled={currentStep === 0}
          aria-label="Previous step"
          title="Previous (←)"
        >
          ◀
        </button>
        <button
          className={`${styles.btn} ${styles.btnPlay}`}
          onClick={() => setPlaying(!isPlaying)}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          title="Play/Pause (Space)"
        >
          {isPlaying ? '⏸' : '▶'}
        </button>
        <button
          className={styles.btn}
          onClick={stepForward}
          disabled={currentStep === max}
          aria-label="Next step"
          title="Next (→)"
        >
          ▶
        </button>
        <button
          className={styles.btn}
          onClick={() => setStep(max)}
          aria-label="Jump to last step"
          title="Last step"
        >
          ⏭
        </button>
      </div>

      {/* Slider */}
      <div className={styles.sliderWrapper}>
        <span className={styles.stepLabel}>{currentStep + 1}</span>
        <div className={styles.sliderTrack}>
          <Slider
            min={0}
            max={max}
            value={currentStep}
            onChange={(v) => setStep(v as number)}
            aria-label="Timeline step"
            styles={{
              track: { backgroundColor: '#89b4fa' },
              handle: {
                borderColor: '#89b4fa',
                backgroundColor: '#89b4fa',
                opacity: 1,
              },
              rail: { backgroundColor: '#45475a' },
            }}
          />
        </div>
        <span className={styles.stepLabel}>{max + 1}</span>
      </div>

      {/* Speed selector */}
      <div className={styles.speedSelector} role="group" aria-label="Playback speed">
        <span className={styles.speedLabel}>Speed:</span>
        {SPEED_OPTIONS.map((opt) => (
          <button
            key={opt.label}
            className={`${styles.speedBtn} ${playbackSpeed === opt.ms ? styles.speedBtnActive : ''}`}
            onClick={() => setPlaybackSpeed(opt.ms)}
            aria-pressed={playbackSpeed === opt.ms}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
