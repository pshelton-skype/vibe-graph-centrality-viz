## Plan: Edge Betweenness Visual Explorer

Build a single-page React + TypeScript app (npm) that visualizes Edge Betweenness Centrality on a small directed sample graph with unweighted edges, with animated step playback and timeline scrubbing. Design the data model so additional algorithms can be plugged in later without reworking the renderer.

**Steps**
1. Phase 1: Project foundation and graph model
2. Initialize a Vite React + TypeScript app using npm with strict TypeScript settings and ESLint.
3. Define a reusable graph schema and keep sample graph data in a dedicated module so node/edge counts and topology can be changed easily later.
4. Define a normalized Step Snapshot schema for timeline playback (graph visuals + algorithm state + narration text).
5. Add a minimal app shell with top control area, graph area, and timeline area.
6. Phase 2: Edge Betweenness engine with step capture
7. Implement Edge Betweenness computation in frontend TypeScript using deterministic shortest-path traversal and deterministic tie-handling.
8. Capture execution as an ordered array of snapshots instead of only final scores.
9. Each snapshot should include: active source-target pair, discovered shortest paths, per-edge path participation counts so far, normalized edge scores, and human-readable step description.
10. Add unit tests for the algorithm implementation on the sample graph and one alternate graph shape.
11. Phase 3: Visualization and interaction
12. Integrate Cytoscape.js for graph rendering and style updates from snapshot data.
13. Implement top radio selector with one option now (Edge Betweenness), but keep selector and algorithm interface extensible for later additions.
14. Animate edge highlighting and thickness/color changes per step; keep node styling secondary.
15. Add side state panel showing current source-target pair, frontier/visited context, edge counts, and current ranking.
16. Phase 4: Timeline controls
17. Implement timeline slider bound to snapshot index with immediate scrub.
18. Add step controls (previous, next, play/pause, reset) and speed controls.
19. Ensure bidirectional stepping is exact by reading snapshots directly, not recomputing.
20. Add keyboard support: left/right for step navigation, space for play/pause.
21. Phase 5: Validation and polish
22. Validate behavior against known expected edge rankings from sample fixtures.
23. Add loading/error/empty states and guardrails for invalid graphs.
24. Improve UX copy so each step explains what changed and why.
25. Document how to add a new algorithm using the shared snapshot contract.

**Relevant files**
- algorithms.md — algorithm source list and centrality definitions to encode in UI labels and docs.
- New project files under src for: graph models, edge-betweenness engine, snapshot types, visualization components, timeline controls, and tests.

**Verification**
1. Run app locally and confirm graph renders with 5-10 nodes and 5-10 edges from configurable sample data.
2. Confirm selecting Edge Betweenness triggers deterministic snapshot generation with no runtime errors.
3. Confirm slider scrubbing to any step updates graph and state panel immediately and consistently.
4. Confirm previous/next/play/pause/reset all work and remain in sync with slider position.
5. Confirm edge ranking at final step matches expected fixture for at least two graphs.
6. Confirm changing sample graph shape/data requires only editing sample graph module (no component rewrites).
7. Confirm tests pass for algorithm calculations and snapshot integrity.

**Decisions**
- Included scope: frontend-only TypeScript implementation, Edge Betweenness algorithm, animated timeline explorer.
- Excluded for MVP: backend API, all other centrality algorithms, large-graph optimization.
- Default rendering choice: Cytoscape.js unless later constraints require a custom D3 pipeline.
- Determinism requirement: fixed traversal/tie order to keep snapshots stable across runs. The visualization should be the same for each run of the algorithm.
- Desktop-only. This will not run on small screens or mobile devices.

**Out-of-Scope**
- No need for more than one algorithm at a time; only one algorithm will be selected.
- No backend or server will ever be required; front-end only.
- No need for accessibility, internationalization, or localization at this time.

**Performance**
Consider these rough performance goals:
- Snapshot generation under 5 sec for 10 nodes
- Slider scrub update under 1 sec
- Playback steady at least 10 fps

**Further Considerations**
1. Directedness policy: treat sample graph as directed by default for consistency with original algorithm notes.
2. Snapshot granularity: one snapshot per source-target completion versus finer snapshots for each BFS expansion (recommend finer for learning value).
3. Future extensibility: preserve a generic algorithm registry interface even with one algorithm in MVP.
