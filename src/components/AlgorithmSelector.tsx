import { useAppStore } from '../store';
import styles from './AlgorithmSelector.module.css';

export function AlgorithmSelector() {
  const { selectedAlgorithmId, selectAlgorithm, availableAlgorithms } =
    useAppStore();
  const algorithms = availableAlgorithms();

  return (
    <div className={styles.container} role="radiogroup" aria-label="Select algorithm">
      <span className={styles.label}>Algorithm:</span>
      {algorithms.map((alg) => (
        <label key={alg.id} className={styles.radioLabel}>
          <input
            type="radio"
            name="algorithm"
            value={alg.id}
            checked={selectedAlgorithmId === alg.id}
            onChange={() => selectAlgorithm(alg.id)}
            aria-label={alg.label}
          />
          <span className={styles.algName}>{alg.label}</span>
          <span className={styles.algDesc}>{alg.description}</span>
        </label>
      ))}
    </div>
  );
}
