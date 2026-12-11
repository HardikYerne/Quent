import { uid, type NodeType, type Roadmap, type WfEdge, type WfNode } from "./store";

/* ---------- Workflow templates ---------- */

type Chain = [NodeType, string, string?][];

function chain(steps: Chain, y = 160): { nodes: WfNode[]; edges: WfEdge[] } {
  const nodes = steps.map(([type, label, detail], i) => ({
    id: uid(),
    type,
    label,
    detail: detail ?? "",
    x: 60 + i * 230,
    y,
  }));
  const edges = nodes.slice(1).map((n, i) => ({ id: uid(), from: nodes[i].id, to: n.id }));
  return { nodes, edges };
}

export const WORKFLOW_TEMPLATES: {
  id: string;
  name: string;
  description: string;
  build: () => { nodes: WfNode[]; edges: WfEdge[] };
}[] = [
  { id: "blank", name: "Blank canvas", description: "Start with a single trigger.", build: () => chain([["trigger", "Start"]]) },
  {
    id: "cicd",
    name: "CI/CD pipeline",
    description: "Push → install → test → build → deploy.",
    build: () => {
      const g = chain([
        ["trigger", "git push", "on: push to main"],
        ["step", "Install", "npm ci"],
        ["check", "Lint & test", "npm run lint && npm test"],
        ["step", "Build image", "docker build"],
        ["deploy", "Deploy", "vercel --prod"],
      ]);
      const preview: WfNode = { id: uid(), type: "deploy", label: "Preview deploy", detail: "on pull_request", x: 750, y: 300 };
      g.nodes.push(preview);
      g.edges.push({ id: uid(), from: g.nodes[2].id, to: preview.id });
      return g;
    },
  },
  {
    id: "learning",
    name: "Learning loop",
    description: "Learn → understand → visualize → implement → build → share.",
    build: () =>
      chain([
        ["trigger", "Pick a topic"],
        ["step", "Learn", "Read docs, watch a lesson"],
        ["step", "Visualize", "Draw the architecture"],
        ["step", "Implement", "Small working example"],
        ["check", "Build a project", "Ship a mini project"],
        ["deploy", "Share", "Write notes, push repo"],
      ]),
  },
];

/* ---------- Roadmap templates ---------- */

type PhaseSpec = [string, (string | [string, boolean])[]];

function board(spec: PhaseSpec[]): Pick<Roadmap, "phases" | "items"> {
  const phases = spec.map(([title]) => ({ id: uid(), title }));
  const items = spec.flatMap(([, items], i) =>
    items.map((it) => {
      const [title, done] = Array.isArray(it) ? it : [it, false];
      return { id: uid(), phaseId: phases[i].id, title, done };
    }),
  );
  return { phases, items };
}

export const ROADMAP_TEMPLATES: {
  id: string;
  name: string;
  description: string;
  build: () => Pick<Roadmap, "phases" | "items">;
}[] = [
  {
    id: "quant",
    name: "Quant platform roadmap",
    description: "The 8 development phases of this platform.",
    build: () =>
      board([
        ["Phase 1 · Foundation", [["Main website & dashboard", true], ["Navigation & app shell", true], ["Dev / light themes", true], ["Contribution streak", true]]],
        ["Phase 2 · CI/CD environment", [["CI/CD learning path", true], "Concept pages for each module", "Case studies"]],
        ["Phase 3 · Resources", ["Technical notes (MDX)", "Source code viewer", "Video lessons", "Architecture diagrams"]],
        ["Phase 4 · CI/CD labs", [["Pipeline execution visualizer", true], "Matrix builds demo", "Rollback simulation"]],
        ["Phase 5 · Docker", ["Docker learning path", "Container lifecycle lab", "Docker Compose project"]],
        ["Phase 6 · Kubernetes", ["Kubernetes learning path", "Pod scheduling lab", "Helm chart project"]],
        ["Phase 7 · More modules", ["Git branching lab", "Linux process lab", "System design simulations"]],
        ["Phase 8 · Platform", ["Global search", "Database + auth", "Progress tracking sync"]],
      ]),
  },
  {
    id: "tech",
    name: "Learn a technology",
    description: "Fundamentals → hands-on → project → share.",
    build: () =>
      board([
        ["Fundamentals", ["Core concepts", "Terminology", "How it works internally"]],
        ["Hands-on", ["Install & set up", "Follow an official tutorial", "Break it and fix it"]],
        ["Project", ["Define the problem", "Build a mini project", "Write a README"]],
        ["Share", ["Publish notes", "Push the repo", "Teach someone"]],
      ]),
  },
  {
    id: "blank",
    name: "Blank board",
    description: "Three empty phases.",
    build: () => board([["Now", []], ["Next", []], ["Later", []]]),
  },
];
