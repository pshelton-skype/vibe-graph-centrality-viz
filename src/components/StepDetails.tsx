import { useAppStore } from '../store';
import styles from './StepDetails.module.css';

function ScoreBar({ score }: { score: number }) {
  return (
    <div className={styles.scoreBarTrack} aria-label={`score ${(score * 100).toFixed(0)}%`}>
      <div
        className={styles.scoreBarFill}
        style={{ width: `${Math.round(score * 100)}%` }}
      />
    </div>
  );
}

export function StepDetails() {
  const { currentSnapshot, result, currentStep, maxStep } = useAppStore();
  const snapshot = currentSnapshot();
  const max = maxStep();

  if (!snapshot) {
    return (
      <aside className={styles.panel}>
        <p className={styles.empty}>No algorithm selected.</p>
      </aside>
    );
  }

  const { algorithmState, title, description } = snapshot;

  const ranked = algorithmState.rankedEdges ?? [];
  const counts = algorithmState.edgePathCounts ?? {};

  return (
    <aside className={styles.panel} aria-label="Step details">
      {/* Step header */}
      <div className={styles.stepHeader}>
        <span className={styles.stepBadge}>
          Step {currentStep + 1} / {max + 1}
        </span>
        <h2 className={styles.title}>{title}</h2>
      </div>

      {/* Narration */}
      <p className={styles.description}>{description}</p>

      {/* Current pair */}
      {algorithmState.currentPairLabel && (
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Current operation</span>
          <code className={styles.pairLabel}>{algorithmState.currentPairLabel}</code>
        </div>
      )}

      {/* Frontier / visited */}
      {algorithmState.frontierNodeIds && algorithmState.frontierNodeIds.length > 0 && (
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Frontier</span>
          <div className={styles.chipRow}>
            {algorithmState.frontierNodeIds.map((id) => (
              <span key={id} className={`${styles.chip} ${styles.chipFrontier}`}>{id}</span>
            ))}
          </div>
        </div>
      )}

      {algorithmState.visitedNodeIds && algorithmState.visitedNodeIds.length > 0 && (
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Visited</span>
          <div className={styles.chipRow}>
            {algorithmState.visitedNodeIds.map((id) => (
              <span key={id} className={`${styles.chip} ${styles.chipVisited}`}>{id}</span>
            ))}
          </div>
        </div>
      )}

      {/* Edge ranking */}
      {ranked.length > 0 && (
        <div className={styles.section}>
          <span className={styles.sectionLabel}>Edge scores (ranked)</span>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Edge</th>
                <th>Paths</th>
                <th>Score</th>
              </tr>
            </thead>
            <tbody>
              {ranked.slice(0, 10).map((e, i) => (
                <tr key={e.id}>
                  <td className={styles.rank}>#{i + 1}</td>
                  <td className={styles.edgeId}>{e.id}</td>
                  <td>{(counts[e.id] ?? 0).toFixed(2)}</td>
                  <td>
                    <div className={styles.scoreCell}>
                      <ScoreBar score={e.score} />
                      <span>{(e.score * 100).toFixed(0)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Summary at completion */}
      {result && currentStep === max && (
        <div className={`${styles.section} ${styles.finalNote}`}>
          <span className={styles.sectionLabel}>Final ranking</span>
          <p className={styles.finalText}>
            Top edge: <strong>{ranked[0]?.id ?? '—'}</strong> with score{' '}
            <strong>{((ranked[0]?.score ?? 0) * 100).toFixed(0)}%</strong>.
            This edge lies on the most shortest paths and is the most critical
            bridge in the network.
          </p>
        </div>
      )}
    </aside>
  );
}
