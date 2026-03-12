import CytoscapeComponent from 'react-cytoscapejs';
import type cytoscape from 'cytoscape';
import { useEffect, useRef } from 'react';
import { useAppStore } from '../store';
import type { StepSnapshot } from '../models/Snapshot';
import styles from './GraphVisualization.module.css';

// ─── Colour helpers ───────────────────────────────────────────────────────────

/** Score 0-1 → HSL colour for edges. Low=grey, high=vivid orange-red. */
function edgeColor(score: number, active: boolean): string {
  if (active) return '#f38ba8'; // active path → rose
  if (score <= 0) return '#45475a';
  const hue = 220 - score * 180; // blue(220) → red(40)
  const sat = 40 + score * 60;
  const light = 35 + score * 35;
  return `hsl(${hue},${sat}%,${light}%)`;
}

/** Edge stroke width 1.5–8 based on score. */
function edgeWidth(score: number, active: boolean): number {
  if (active) return 6;
  return 1.5 + score * 6.5;
}

/** Node background colour: highlighted = teal, normal = dark slate. */
function nodeColor(highlighted: boolean, score: number): string {
  if (highlighted) return '#89dceb';
  if (score > 0) return `hsl(255,${30 + score * 40}%,${40 + score * 20}%)`;
  return '#313244';
}

// ─── Layout config ────────────────────────────────────────────────────────────

const LAYOUT: cytoscape.LayoutOptions = {
  name: 'breadthfirst',
  directed: true,
  padding: 40,
  spacingFactor: 1.6,
};

// ─── Static stylesheet (structural — colours are applied dynamically) ─────────

const BASE_STYLESHEET: cytoscape.StylesheetStyle[] = [
  {
    selector: 'node',
    style: {
      'background-color': '#313244',
      'border-width': 2,
      'border-color': '#585b70',
      label: 'data(label)',
      color: '#cdd6f4',
      'font-size': 13,
      'text-valign': 'center',
      'text-halign': 'center',
      width: 42,
      height: 42,
      'font-weight': 'bold',
    },
  },
  {
    selector: 'edge',
    style: {
      width: 2,
      'line-color': '#45475a',
      'target-arrow-color': '#45475a',
      'target-arrow-shape': 'triangle',
      'curve-style': 'bezier',
      'arrow-scale': 1.2,
    },
  },
];

// ─── Apply snapshot styles to a live Cytoscape instance ──────────────────────

function applySnapshot(
  cy: cytoscape.Core,
  snapshot: StepSnapshot,
): void {
  for (const ns of snapshot.nodes) {
    const ele = cy.getElementById(ns.id);
    if (!ele.length) continue;
    ele.style({
      'background-color': nodeColor(ns.highlighted, ns.score),
      'border-color': ns.highlighted ? '#89dceb' : '#585b70',
      'border-width': ns.highlighted ? 3 : 2,
    });
  }
  for (const es of snapshot.edges) {
    const ele = cy.getElementById(es.id);
    if (!ele.length) continue;
    const col = edgeColor(es.score, es.active);
    ele.style({
      'line-color': col,
      'target-arrow-color': col,
      width: edgeWidth(es.score, es.active),
      opacity: es.visited && !es.active ? 0.55 : 1,
    });
  }
}

// ─── Component ───────────────────────────────────────────────────────────────

export function GraphVisualization() {
  const cyRef = useRef<cytoscape.Core | null>(null);
  const { graph, currentSnapshot } = useAppStore();
  const snapshot = currentSnapshot();

  // Convert our graph model → Cytoscape elements format.
  const elements: cytoscape.ElementDefinition[] = [
    ...graph.nodes.map((n) => ({
      data: { id: n.id, label: n.label },
    })),
    ...graph.edges.map((e) => ({
      data: { id: e.id, source: e.source, target: e.target },
    })),
  ];

  // Apply snapshot styles whenever step changes (without re-mounting Cytoscape).
  useEffect(() => {
    if (!cyRef.current || !snapshot) return;
    applySnapshot(cyRef.current, snapshot);
  }, [snapshot]);

  return (
    <div className={styles.wrapper}>
      <CytoscapeComponent
        elements={elements}
        layout={LAYOUT}
        stylesheet={BASE_STYLESHEET}
        style={{ width: '100%', height: '100%' }}
        cy={(cy) => {
          cyRef.current = cy;
          if (snapshot) applySnapshot(cy, snapshot);
        }}
      />
    </div>
  );
}
