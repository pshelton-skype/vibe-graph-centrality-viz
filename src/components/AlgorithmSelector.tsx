import { useAppStore } from '../store';
import styles from './AlgorithmSelector.module.css';

export function AlgorithmSelector() {
  const { selectedAlgorithmId, selectAlgorithm, availableAlgorithms } =
    useAppStore();
  const algorithms = availableAlgorithms();
  const selected = algorithms.find((a) => a.id === selectedAlgorithmId);

  return (
    <div className={styles.container}>
      <div className={styles.radioRow} role="radiogroup" aria-label="Select algorithm">
        {algorithms.map((alg) => (
          <label
            key={alg.id}
            className={`${styles.radioLabel} ${selectedAlgorithmId === alg.id ? styles.radioLabelActive : ''}`}
          >
            <input
              type="radio"
              name="algorithm"
              value={alg.id}
              checked={selectedAlgorithmId === alg.id}
              onChange={() => selectAlgorithm(alg.id)}
              aria-label={alg.label}
            />
            <span className={styles.algName}>{alg.label}</span>
          </label>
        ))}
      </div>

      <div className={styles.descRow}>
        {selected
          ? <span className={styles.descText}>{selected.description}</span>
          : <span className={styles.descPlaceholder}>Select an algorithm to see its description.</span>}
      </div>
    </div>
  );
}
