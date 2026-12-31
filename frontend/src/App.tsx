import { useState, useEffect } from "react";
import { MotionConfig } from "framer-motion";
import { Terminal, PanelLeftClose, PanelLeftOpen, ChevronRight, House } from "lucide-react";
import { Chat } from "./components/Chat";
import { GamePage } from "./components/game/GamePage";
import { Blueprint } from "./components/Blueprint";
import { AgentPage } from "./components/AgentPage";
import { PortfolioPage } from "./components/PortfolioPage";
import { EvalPage } from "./components/EvalPage";
import { VisualizePage } from "./components/VisualizePage";
import { WorkflowPage } from "./components/WorkflowPage";
import { MultiAgentPage } from "./components/MultiAgentPage";
import { HomePage } from "./components/HomePage";
import { ModelSelector } from "./components/ModelSelector";
import { TerminalSidebar } from "./components/TerminalSidebar";
import { ProcessProvider, useProcess } from "./context/ProcessContext";
import { fetchStatus, SystemStatus } from "./api/client";
import { MODULES, MODULE_GROUPS, ModuleId } from "./modules";

type Tab = "home" | ModuleId;

// ─── Connection status ─────────────────────────────────────────────────────

function ConnectionStatus({ status, collapsed }: { status: SystemStatus | null | undefined; collapsed: boolean }) {
  const [dot, text] =
    status === undefined ? ["bg-slate-400", "Connecting…"]
    : status === null ? ["bg-red-600", "Backend offline"]
    : status.chroma_status !== "running" ? ["bg-amber-500", "Vector store error"]
    : status.ollama === "no_api_key" ? ["bg-amber-500", "AI key missing"]
    : status.ollama === "offline" ? ["bg-amber-500", "Ollama offline"]
    : ["bg-emerald-500", "Connected"];

  return (
    <div role="status" title={text} className={`flex items-center gap-2.5 px-4 h-12 border-t border-line text-sm text-ink-2 ${collapsed ? "justify-center" : ""}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
      <span className={collapsed ? "sr-only" : "truncate"}>{text}</span>
    </div>
  );
}

// ─── Desktop sidebar nav ───────────────────────────────────────────────────

function NavItem({ active, collapsed, onClick, icon: Icon, label, iconClass }: {
  active: boolean; collapsed: boolean; onClick: () => void;
  icon: typeof House; label: string; iconClass: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      aria-label={label}
      title={collapsed ? label : undefined}
      className={`flex w-full items-center gap-3 rounded-lg px-3 h-9 text-sm transition-colors ${
        active ? "bg-surface-accent font-medium text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
      } ${collapsed ? "justify-center" : ""}`}
    >
      <Icon size={17} className={`shrink-0 ${active ? iconClass : ""}`} />
      {!collapsed && <span className="truncate">{label}</span>}
    </button>
  );
}

function IconNav({ tab, setTab, status }: { tab: Tab; setTab: (t: Tab) => void; status: SystemStatus | null | undefined }) {
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1024);

  return (
    <nav
      aria-label="Main"
      className={`hidden md:flex flex-col bg-surface shrink-0 border-r border-line overflow-hidden transition-[width] duration-200 ${
        collapsed ? "w-16" : "w-[232px]"
      }`}
    >
      <div className={`flex items-center h-14 shrink-0 px-4 ${collapsed ? "justify-center" : "justify-between"}`}>
        {!collapsed && (
          <button onClick={() => setTab("home")} className="flex items-center gap-2.5 font-semibold whitespace-nowrap">
            <img src="/favicon.svg" alt="" width={28} height={28} /> AI Studio
          </button>
        )}
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="icon-btn"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
        >
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 pb-3">
        <NavItem active={tab === "home"} collapsed={collapsed} onClick={() => setTab("home")} icon={House} label="Home" iconClass="text-brand-600" />
        {MODULE_GROUPS.map((g) => (
          <div key={g.name} className="mt-4">
            {collapsed ? <div className="mx-3 mb-2 border-t border-line" /> : <p className="label px-3 mb-1">{g.name}</p>}
            {g.modules.map((m) => (
              <NavItem key={m.id} active={tab === m.id} collapsed={collapsed} onClick={() => setTab(m.id)} icon={m.icon} label={m.label} iconClass={m.text} />
            ))}
          </div>
        ))}
      </div>

      <ConnectionStatus status={status} collapsed={collapsed} />
    </nav>
  );
}

// ─── Mobile bottom nav — horizontally scrollable ───────────────────────────

function MobileNav({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
  return (
    <nav aria-label="Main" className="md:hidden fixed bottom-0 inset-x-0 h-16 bg-surface border-t border-line flex z-30 overflow-x-auto">
      {[{ id: "home" as Tab, label: "Home", icon: House, text: "text-brand-600" }, ...MODULES].map((m) => (
        <button
          key={m.id}
          onClick={() => setTab(m.id)}
          aria-current={tab === m.id ? "page" : undefined}
          className={`flex-none flex flex-col items-center justify-center gap-1 px-3 min-w-[68px] text-[11px] font-medium whitespace-nowrap ${
            tab === m.id ? m.text : "text-ink-2"
          }`}
        >
          <m.icon size={19} />
          {m.label}
        </button>
      ))}
    </nav>
  );
}

// ─── App ───────────────────────────────────────────────────────────────────

function AppInner() {
  const { log } = useProcess();
  const [tab, setTab]                     = useState<Tab>("home");
  const [collection, setCollection]       = useState("default");
  const [selectedModel, setSelectedModel] = useState("");
  const [terminalOpen, setTerminalOpen]   = useState(false);

  const [status, setStatus] = useState<SystemStatus | null | undefined>(undefined);
  const online = status === undefined ? undefined : status !== null;

  useEffect(() => {
    const poll = () => fetchStatus().then(setStatus, () => setStatus(null));
    poll();
    const t = setInterval(poll, 8000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (online === undefined) return;
    log("SYSTEM", online ? "Backend connected" : "Backend unreachable", online ? "success" : "error");
  }, [online, log]);

  useEffect(() => {
    if (selectedModel) log("MODEL", `Active model: ${selectedModel}`, "info");
  }, [selectedModel]);

  const title = MODULES.find((m) => m.id === tab)?.title ?? "Home";

  useEffect(() => {
    log("SYSTEM", `Switched to ${title}`, "info");
  }, [title, log]);

  return (
    <div className="h-dvh flex overflow-hidden">
      <IconNav tab={tab} setTab={setTab} status={status} />

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="flex items-center justify-between gap-3 px-4 h-14 bg-surface border-b border-line shrink-0">
          <div className="flex items-center gap-1.5 text-sm min-w-0">
            <button onClick={() => setTab("home")} className="flex items-center gap-2 text-ink-2 hover:text-ink transition-colors shrink-0" aria-label="AI Studio home">
              <img src="/favicon.svg" alt="" width={26} height={26} className="md:hidden" />
              <span className="hidden md:inline">AI Studio</span>
            </button>
            <ChevronRight size={14} className="text-ink-3 shrink-0" />
            <span className="font-medium truncate">{title}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ModelSelector value={selectedModel} onChange={setSelectedModel} />
            <button onClick={() => setTerminalOpen((o) => !o)} aria-pressed={terminalOpen} aria-label="Process monitor" className="btn-quiet">
              <Terminal size={14} />
              <span className="hidden sm:inline">Monitor</span>
            </button>
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden min-w-0">
          {/* Tool panels — all mounted, toggled with CSS to preserve state */}
          <div className="flex-1 overflow-hidden min-w-0 relative mb-16 md:mb-0">
            {/* Home holds no state, so it only runs while visible */}
            {tab === "home" && (
              <div className="absolute inset-0 flex overflow-hidden">
                <HomePage onNavigate={setTab} status={status} />
              </div>
            )}
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "chat"      ? "" : "invisible pointer-events-none"}`}>
              <Chat collection={collection} onSelectCollection={setCollection} model={selectedModel} />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "game"      ? "" : "invisible pointer-events-none"}`}>
              <GamePage model={selectedModel} collection={collection} />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "agent"     ? "" : "invisible pointer-events-none"}`}>
              <AgentPage collection={collection} model={selectedModel} />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "portfolio" ? "" : "invisible pointer-events-none"}`}>
              <PortfolioPage />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "eval"      ? "" : "invisible pointer-events-none"}`}>
              <EvalPage />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "visualize" ? "" : "invisible pointer-events-none"}`}>
              <VisualizePage />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "workflow"  ? "" : "invisible pointer-events-none"}`}>
              <WorkflowPage active={tab === "workflow"} />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "multi-agent" ? "" : "invisible pointer-events-none"}`}>
              <MultiAgentPage collection={collection} />
            </div>
            <div className={`absolute inset-0 flex overflow-hidden ${tab === "blueprint" ? "" : "invisible pointer-events-none"}`}>
              <Blueprint />
            </div>
          </div>

          <TerminalSidebar open={terminalOpen} onClose={() => setTerminalOpen(false)} status={status} />
        </div>
      </div>

      <MobileNav tab={tab} setTab={setTab} />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ProcessProvider>
        <AppInner />
      </ProcessProvider>
    </MotionConfig>
  );
}
