import {
  ActivityIcon,
  AtomIcon,
  BotIcon,
  BoxesIcon,
  CodeIcon,
  ComponentIcon,
  CpuIcon,
  FileCodeIcon,
  Gamepad2Icon,
  GaugeIcon,
  LayersIcon,
  LayoutTemplateIcon,
  PaletteIcon,
  PlugIcon,
  SearchIcon,
  ServerIcon,
  ShieldIcon,
  SmartphoneIcon,
  SparklesIcon,
  TestTubeIcon,
  WrenchIcon,
  BookOpenIcon,
  BoxIcon,
  BrainIcon,
  CloudIcon,
  ContainerIcon,
  DatabaseIcon,
  FileTextIcon,
  FolderIcon,
  GitBranchIcon,
  GlobeIcon,
  InfinityIcon,
  NetworkIcon,
  ShipIcon,
  SquareIcon,
  TerminalIcon,
  type LucideIcon,
  LightbulbIcon,
  ChartScatterIcon,
  LanguagesIcon,
  MessageSquareTextIcon,
  WandSparklesIcon,
  FileSearchIcon,
  WaypointsIcon,
  BlocksIcon,
  CableIcon,
  MessagesSquareIcon,
  SlidersHorizontalIcon,
  LayoutGridIcon,
  RocketIcon,
  ShieldCheckIcon,
  ScanEyeIcon,
  AudioLinesIcon,
  GamepadIcon,
  AwardIcon,
  BrainCogIcon,
  BugIcon,
  BugOffIcon,
  CloudCogIcon,
  CrosshairIcon,
  FingerprintIcon,
  FlagIcon,
  GlobeLockIcon,
  KeyRoundIcon,
  MonitorCheckIcon,
  RadarIcon,
  ScaleIcon,
  SirenIcon,
  GlassesIcon,
  BinaryIcon,
  SigmaIcon,
  RouterIcon,
  ZapIcon,
  HardDriveIcon,
  EyeOffIcon,
  MapPinnedIcon,
  DnaIcon,
  CopyIcon,
  Building2Icon,
  LandmarkIcon,
  CircuitBoardIcon,
  ApertureIcon,
  CogIcon,
  PackageCheckIcon,
  ListTreeIcon,
  ChartCandlestickIcon,
  SquareFunctionIcon,
  ChartLineIcon,
  PercentIcon,
  TrendingUpIcon,
  ShieldAlertIcon,
  BrainCircuitIcon,
  ServerCogIcon,
} from "lucide-react";
import { getCatalogTech } from "@/lib/catalog";
import type { EntryKind, EntryStatus } from "@/lib/store";

const TECH_ICONS: Record<string, LucideIcon> = {
  cicd: InfinityIcon,
  docker: ContainerIcon,
  kubernetes: ShipIcon,
  git: GitBranchIcon,
  linux: TerminalIcon,
  cloud: CloudIcon,
  "system-design": NetworkIcon,
  networking: GlobeIcon,
  databases: DatabaseIcon,
  "ai-ml": BrainIcon,
};

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  languages: CodeIcon,
  frontend: LayoutTemplateIcon,
  backend: ServerIcon,
  databases: DatabaseIcon,
  devops: InfinityIcon,
  containers: ContainerIcon,
  kubernetes: ShipIcon,
  cloud: CloudIcon,
  linux: TerminalIcon,
  networking: GlobeIcon,
  "system-design": NetworkIcon,
  "ai-ml": BrainIcon,
  llm: SparklesIcon,
  "ai-fundamentals": LightbulbIcon,
  "machine-learning": ChartScatterIcon,
  "deep-learning": NetworkIcon,
  nlp: LanguagesIcon,
  llms: MessageSquareTextIcon,
  "generative-ai": WandSparklesIcon,
  rag: FileSearchIcon,
  "vector-databases": WaypointsIcon,
  "ai-agents": BotIcon,
  "agent-frameworks": BlocksIcon,
  mcp: CableIcon,
  chatbots: MessagesSquareIcon,
  "fine-tuning": SlidersHorizontalIcon,
  "ai-platforms": LayoutGridIcon,
  mlops: RocketIcon,
  "ai-safety": ShieldCheckIcon,
  "computer-vision": ScanEyeIcon,
  "speech-audio": AudioLinesIcon,
  "reinforcement-learning": GamepadIcon,
  "data-engineering": LayersIcon,
  security: ShieldIcon,
  "security-fundamentals": ShieldIcon,
  "network-security": NetworkIcon,
  "web-security": GlobeLockIcon,
  "api-security": PlugIcon,
  "cryptography": KeyRoundIcon,
  "iam": FingerprintIcon,
  "ethical-hacking": BugIcon,
  "red-team": CrosshairIcon,
  "blue-team": RadarIcon,
  "incident-response": SirenIcon,
  "malware-analysis": BugOffIcon,
  "cloud-security": CloudCogIcon,
  "devsecops": ShieldCheckIcon,
  "endpoint-security": MonitorCheckIcon,
  "mobile-iot-security": SmartphoneIcon,
  "grc": ScaleIcon,
  "ai-security": BrainCogIcon,
  "security-certs": AwardIcon,
  "ctf": FlagIcon,
  mobile: SmartphoneIcon,
  testing: TestTubeIcon,
  observability: ActivityIcon,
  iac: FileCodeIcon,
  web3: BoxesIcon,
  gamedev: Gamepad2Icon,
  embedded: CpuIcon,
  architecture: ComponentIcon,
  "dev-tools": WrenchIcon,
  api: PlugIcon,
  search: SearchIcon,
  design: PaletteIcon,
  automation: BotIcon,
  hpc: GaugeIcon,
  emerging: AtomIcon,
  dsa: ListTreeIcon,
  "quant-fundamentals": ChartCandlestickIcon,
  "quant-math": SquareFunctionIcon,
  "quant-stats": ChartLineIcon,
  derivatives: PercentIcon,
  "algo-trading": TrendingUpIcon,
  "quant-risk": ShieldAlertIcon,
  "quant-ml": BrainCircuitIcon,
  "quant-tools": WrenchIcon,
  "trading-systems": ServerCogIcon,
  "quantum-computing": AtomIcon,
  robotics: BotIcon,
  xr: GlassesIcon,
  compilers: BinaryIcon,
  "scientific-computing": SigmaIcon,
  "edge-computing": RouterIcon,
  serverless: ZapIcon,
  storage: HardDriveIcon,
  "privacy-engineering": EyeOffIcon,
  geospatial: MapPinnedIcon,
  bioinformatics: DnaIcon,
  "digital-twin": CopyIcon,
  "enterprise-software": Building2Icon,
  fintech: LandmarkIcon,
  "chip-design": CircuitBoardIcon,
  "computer-graphics": ApertureIcon,
  "runtime-systems": CogIcon,
  "product-engineering": PackageCheckIcon,
};

export function CategoryIcon({ slug, size = 15, className }: { slug: string; size?: number; className?: string }) {
  const Icon = CATEGORY_ICONS[slug] ?? SquareIcon;
  return <Icon size={size} strokeWidth={1.75} className={className} />;
}

/** Icon for a learning space, or for a catalog technology (its first category's icon). */
export function TechIcon({ slug, size = 15, className }: { slug: string; size?: number; className?: string }) {
  const cat = getCatalogTech(slug)?.categories[0];
  const Icon = TECH_ICONS[slug] ?? (cat ? CATEGORY_ICONS[cat] : undefined) ?? SquareIcon;
  return <Icon size={size} strokeWidth={1.75} className={className} />;
}

const KIND_ICONS: Record<EntryKind, LucideIcon> = {
  project: FolderIcon,
  "mini-project": BoxIcon,
  topic: BookOpenIcon,
  note: FileTextIcon,
};

export function KindIcon({ kind, size = 15, className }: { kind: EntryKind; size?: number; className?: string }) {
  const Icon = KIND_ICONS[kind];
  return <Icon size={size} strokeWidth={1.75} className={className} />;
}

/** Small status glyph: dashed ring (planned), half-filled (in progress), filled check (done). */
export function StatusIcon({ status, size = 14 }: { status: EntryStatus; size?: number }) {
  if (status === "planned")
    return (
      <svg width={size} height={size} viewBox="0 0 14 14" className="shrink-0 text-faint">
        <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2.2 2" />
      </svg>
    );
  if (status === "in-progress")
    return (
      <svg width={size} height={size} viewBox="0 0 14 14" className="shrink-0 text-warn">
        <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M7 3.5A3.5 3.5 0 0 1 7 10.5Z" fill="currentColor" />
      </svg>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" className="shrink-0 text-ok">
      <circle cx="7" cy="7" r="6.25" fill="currentColor" />
      <path d="M4.4 7.2l1.8 1.8 3.5-3.7" fill="none" stroke="var(--panel)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Progress({ value, className = "" }: { value: number; className?: string }) {
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-panel-2 ${className}`}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${Math.round(value * 100)}%` }} />
    </div>
  );
}
