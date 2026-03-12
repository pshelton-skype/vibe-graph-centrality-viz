// ─── Core Graph Model ─────────────────────────────────────────────────────────

export interface NodeDef {
  id: string;
  label: string;
}

export interface EdgeDef {
  id: string;
  source: string;
  target: string;
  /** Optional weight (default 1). Used by weighted future algorithms. */
  weight?: number;
}

export interface GraphDefinition {
  id: string;
  label: string;
  directed: boolean;
  nodes: NodeDef[];
  edges: EdgeDef[];
}
