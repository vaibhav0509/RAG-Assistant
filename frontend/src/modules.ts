import {
  MessageSquare, BrainCircuit, Users, GitBranch, FlaskConical, Telescope, Gamepad2, FileUser, Compass,
} from "lucide-react";

export type ModuleId = "chat" | "agent" | "multi-agent" | "workflow" | "eval" | "visualize" | "game" | "portfolio" | "blueprint";

export interface Module {
  id: ModuleId;
  label: string;
  title: string;
  description: string;
  action: string;
  icon: typeof MessageSquare;
  /** Icon and text colour. Every shade here passes 4.5:1 on white. */
  text: string;
  /** Soft tile behind the icon. */
  tile: string;
}

export const MODULE_GROUPS: { name: string; modules: Module[] }[] = [
  {
    name: "Build",
    modules: [
      { id: "chat", label: "Chat", title: "RAG Chat", icon: MessageSquare, text: "text-blue-700", tile: "bg-gradient-to-br from-blue-100 to-cyan-100",
        description: "Ask questions about your documents and see which passages each answer used.", action: "Start a chat" },
      { id: "agent", label: "Agent", title: "ReAct Agent", icon: BrainCircuit, text: "text-violet-700", tile: "bg-gradient-to-br from-violet-100 to-pink-100",
        description: "An agent that picks between document search, web search and a calculator, one step at a time.", action: "Run the agent" },
      { id: "multi-agent", label: "Multi-Agent", title: "Multi-Agent Pipeline", icon: Users, text: "text-pink-700", tile: "bg-gradient-to-br from-pink-100 to-violet-100",
        description: "Chain specialist agents, such as research, write and review. Each one sees the earlier output.", action: "Build a pipeline" },
      { id: "workflow", label: "Workflow", title: "Workflow Builder", icon: GitBranch, text: "text-emerald-700", tile: "bg-gradient-to-br from-emerald-100 to-teal-100",
        description: "Connect retrieval, web search and model nodes on a canvas, then watch each one run.", action: "Open the canvas" },
    ],
  },
  {
    name: "Analyse",
    modules: [
      { id: "eval", label: "Eval", title: "RAG Evaluation", icon: FlaskConical, text: "text-fuchsia-700", tile: "bg-gradient-to-br from-pink-100 to-purple-100",
        description: "Score your questions for context relevance, faithfulness and answer relevance.", action: "Run an evaluation" },
      { id: "visualize", label: "Visualize", title: "Embeddings & Context", icon: Telescope, text: "text-cyan-700", tile: "bg-gradient-to-br from-cyan-100 to-indigo-100",
        description: "Plot your chunks in 2D, inspect the prompt context and compare chunking strategies.", action: "Explore embeddings" },
    ],
  },
  {
    name: "Create",
    modules: [
      { id: "game", label: "Quiz", title: "Quiz Game", icon: Gamepad2, text: "text-amber-700", tile: "bg-gradient-to-br from-amber-100 to-orange-100",
        description: "Generate multiple-choice questions from your documents, the web or the model.", action: "Start a quiz" },
      { id: "portfolio", label: "Portfolio", title: "CV to Portfolio", icon: FileUser, text: "text-orange-700", tile: "bg-gradient-to-br from-orange-100 to-rose-100",
        description: "Turn a PDF résumé into a portfolio page, with five templates to choose from.", action: "Upload a CV" },
    ],
  },
  {
    name: "Reference",
    modules: [
      { id: "blueprint", label: "Blueprint", title: "Docs & Architecture", icon: Compass, text: "text-slate-700", tile: "bg-slate-100",
        description: "Setup steps, pipeline diagrams and the reasoning behind the main design choices.", action: "Read the docs" },
    ],
  },
];

export const MODULES = MODULE_GROUPS.flatMap((g) => g.modules);
