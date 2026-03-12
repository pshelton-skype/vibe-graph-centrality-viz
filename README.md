# Graph Centrality Explorer

An interactive single-page app for visualising how graph centrality algorithms work step-by-step. Select an algorithm, watch it execute on a sample graph, and scrub the timeline to explore each stage at your own pace.

Built with React, TypeScript, Vite, Cytoscape.js, and Zustand.

## Prerequisites

- [Node.js](https://nodejs.org/) 18 or later
- npm 9 or later (bundled with Node.js)

## Installation

```bash
npm install
```

## Development

Start the local dev server with hot-module replacement:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Testing

Run the unit test suite once:

```bash
npm test
```

Run tests in watch mode (re-runs on file save):

```bash
npm run test:watch
```

## Type checking

```bash
npx tsc --noEmit
```

## Production build

```bash
npm run build
```

Output is written to `dist/`. Preview the production build locally:

```bash
npm run preview
```

## Usage

1. **Select an algorithm** using the radio buttons at the top of the page.
2. **Read the step description** in the right-hand panel to understand what the algorithm is doing at the current moment.
3. **Scrub the timeline slider** at the bottom to jump to any step.
4. **Use the transport controls** to step forward/back or play through the execution automatically.

### Keyboard shortcuts

| Key | Action |
|-----|--------|
| `→` | Next step |
| `←` | Previous step |
| `Space` | Play / Pause |

## Changing the sample graph

The graph is defined in a single file — no component rewrites needed:

```
src/sampleGraph.ts
```

Edit the `nodes` and `edges` arrays there to use a different topology, add more nodes, or adjust edge structure. The algorithm engine and visualiser will pick up the change automatically on the next dev-server reload.

## Adding a new algorithm

1. Create `src/algorithms/yourAlgorithm.ts` and implement the `AlgorithmRunner` interface exported from `src/models/Snapshot.ts`.
2. Register it in `src/algorithms/index.ts` by appending it to `ALGORITHM_REGISTRY`.
3. The radio selector and visualiser will include it automatically — no other files need to change.

## Project structure

```
src/
├── algorithms/        # Algorithm runners and registry
├── components/        # React UI components
├── models/            # TypeScript interfaces (Graph, Snapshot, AlgorithmRunner)
├── store/             # Zustand application state
├── sampleGraph.ts     # Sample graph definition (edit to change topology)
├── App.tsx            # Top-level layout
└── main.tsx           # Entry point
```
