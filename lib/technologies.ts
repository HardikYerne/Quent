import { getCatalogTech } from "./catalog";

export type Module = { title: string; concepts: string[] };
export type CodeSample = { file: string; body: string };

export type Technology = {
  slug: string;
  name: string;
  category: string;
  glyph: string;
  summary: string;
  topics: string[];
  lab: string; // planned / available interactive demo
  labReady?: boolean;
  modules?: Module[];
  code?: CodeSample;
};

export const TECHNOLOGIES: Technology[] = [
  {
    slug: "cicd",
    name: "CI/CD",
    category: "CI/CD",
    glyph: "CI",
    summary: "Automate building, testing and shipping code on every change.",
    topics: ["Continuous Integration", "Continuous Deployment", "Pipelines", "GitHub Actions", "Jenkins"],
    lab: "Pipeline execution visualization",
    labReady: true,
    modules: [
      {
        title: "1. Introduction to CI/CD",
        concepts: [
          "The problem: slow, manual, risky releases",
          "Continuous Integration vs Continuous Delivery vs Continuous Deployment",
          "The fast feedback loop",
        ],
      },
      {
        title: "2. Core concepts and terminology",
        concepts: [
          "Pipeline → stage → job → step",
          "Triggers: push, pull request, schedule, manual",
          "Runners / agents",
          "Artifacts and caches",
          "Environments and secrets",
        ],
      },
      {
        title: "3. How CI/CD works internally",
        concepts: [
          "Git event → webhook → workflow scheduler",
          "Job queueing and runner assignment",
          "Isolation with containers and VMs",
          "Status checks reported back to the pull request",
        ],
      },
      {
        title: "4. Pipeline architecture and workflow",
        concepts: [
          "Build → Test → Package → Deploy",
          "Parallel vs sequential jobs, matrix builds",
          "Promotion: dev → staging → production",
          "Rollbacks and deployment strategies (blue/green, canary)",
        ],
      },
      {
        title: "5. Tools and technologies",
        concepts: ["GitHub Actions", "Jenkins", "GitLab CI", "Argo CD and GitOps"],
      },
      {
        title: "6. Practical implementation",
        concepts: [
          "Write a GitHub Actions workflow for a Node.js app",
          "Add lint and test gates",
          "Build and push a Docker image",
          "Deploy automatically to Vercel",
        ],
      },
    ],
    code: {
      file: ".github/workflows/ci.yml",
      body: `name: CI
on:
  push:
    branches: [main]
  pull_request:

jobs:
  build-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build`,
    },
  },
  {
    slug: "docker",
    name: "Docker",
    category: "Containerization",
    glyph: "DK",
    summary: "Package applications and their dependencies into portable containers.",
    topics: ["Docker", "Container Images", "Docker Compose", "Container Networking"],
    lab: "Container lifecycle simulation",
    code: {
      file: "Dockerfile",
      body: `FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
COPY --from=build /app ./
EXPOSE 3000
CMD ["npm", "start"]`,
    },
  },
  {
    slug: "kubernetes",
    name: "Kubernetes",
    category: "Orchestration",
    glyph: "K8",
    summary: "Run and scale containers across a cluster of machines.",
    topics: ["Kubernetes", "Pods", "Services", "Deployments", "Helm"],
    lab: "Pod scheduling and deployment visualization",
    code: {
      file: "deployment.yaml",
      body: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels: { app: web }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: ghcr.io/you/web:1.0.0
          ports:
            - containerPort: 3000`,
    },
  },
  {
    slug: "git",
    name: "Git",
    category: "Version Control",
    glyph: "GIT",
    summary: "Track changes, branch, merge and collaborate on code.",
    topics: ["Git", "GitHub", "Branching", "Pull Requests"],
    lab: "Interactive branching and merging",
  },
  {
    slug: "linux",
    name: "Linux",
    category: "Operating Systems",
    glyph: "SH",
    summary: "The shell, processes, memory and file systems behind every server.",
    topics: ["Linux", "Shell", "Processes", "Memory", "File Systems"],
    lab: "Process scheduling visualization",
  },
  {
    slug: "cloud",
    name: "Cloud Computing",
    category: "Cloud Computing",
    glyph: "CL",
    summary: "Compute, storage and networking on AWS, Azure and GCP.",
    topics: ["AWS", "Azure", "GCP", "Cloud Infrastructure"],
    lab: "Cloud architecture builder",
  },
  {
    slug: "system-design",
    name: "System Design",
    category: "System Design",
    glyph: "SD",
    summary: "Design systems that scale, stay available and stay fast.",
    topics: ["Scalability", "Caching", "Load Balancing", "Distributed Systems"],
    lab: "Load balancing and caching simulation",
  },
  {
    slug: "networking",
    name: "Networking",
    category: "Networking",
    glyph: "NET",
    summary: "How data moves: HTTP, TCP/IP, DNS and secure connections.",
    topics: ["HTTP", "TCP/IP", "DNS", "WebSockets", "Network Security"],
    lab: "Request-response flow simulation",
  },
  {
    slug: "databases",
    name: "Databases",
    category: "Databases",
    glyph: "DB",
    summary: "Store and query data with SQL, NoSQL and caches.",
    topics: ["SQL", "NoSQL", "MongoDB", "PostgreSQL", "Redis"],
    lab: "Query execution and indexing visualization",
  },
  {
    slug: "ai-ml",
    name: "AI/ML Engineering",
    category: "AI/ML Engineering",
    glyph: "AI",
    summary: "Build, deploy and operate machine learning and LLM systems.",
    topics: ["Machine Learning", "LLMs", "RAG", "Model Deployment", "MLOps"],
    lab: "RAG pipeline visualization",
  },
];

export const OTHER_TECH = { slug: "general", name: "General", glyph: "··" };

export function getTech(slug: string) {
  return TECHNOLOGIES.find((t) => t.slug === slug);
}

/** True for a learning space or any catalog technology — the only things that can be starred. */
export function isKnownTech(slug: string) {
  return !!(getTech(slug) || getCatalogTech(slug));
}

/** Display name for a curated learning space or any catalog technology. */
export function techName(slug: string) {
  return getTech(slug)?.name ?? getCatalogTech(slug)?.name ?? OTHER_TECH.name;
}

/** Where a technology lives: its learning space if it has one, otherwise its catalog page. */
export function techHref(slug: string) {
  if (getTech(slug)) return `/${slug}`;
  if (getCatalogTech(slug)) return `/t/${slug}`;
  return "/technologies";
}
