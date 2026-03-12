import { AlgorithmSelector } from './components/AlgorithmSelector';
import { GraphVisualization } from './components/GraphVisualization';
import { StepDetails } from './components/StepDetails';
import { Timeline } from './components/Timeline';
import styles from './App.module.css';

export default function App() {
  return (
    <div className={styles.app}>
      {/* Top bar: algorithm selection */}
      <header className={styles.header}>
        <div className={styles.brand}>Graph Centrality Explorer</div>
        <AlgorithmSelector />
      </header>

      {/* Main area: graph + side panel */}
      <main className={styles.main}>
        <GraphVisualization />
        <StepDetails />
      </main>

      {/* Bottom: timeline */}
      <footer className={styles.footer}>
        <Timeline />
      </footer>
    </div>
  );
}
