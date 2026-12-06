import type { ExtensionAPI, ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import catalogJson from "../content/omp-tips.json" with { type: "json" };
import pkg from "../package.json" with { type: "json" };
import { doctorReport } from "./doctor.ts";
import { type SeenState, markSeen, pickTip } from "./picker.ts";
import {
	type Config,
	loadConfig,
	loadState,
	logEvent,
	saveState,
	saveConfig,
	tipsDir,
} from "./store.ts";
import {
	type Tip,
	commandTips,
	detailBlock,
	parseCurated,
	skillTips,
	tipLine,
	tipWidgetLines,
	toolTips,
} from "./tips.ts";

const VERSION: string = pkg.version;
const CURATED = parseCurated(catalogJson);

interface Runtime {
	sessionId: string | undefined;
	config: Config;
	tips: Tip[];
	expanded: boolean;
	used: Set<string>;
	recent: Tip[];
	state: SeenState;
	current?: Tip;
	pinned: boolean;
	sessionOff: boolean;
	duringTurn: boolean;
	ticker?: ReturnType<ExtensionContext["setInterval"]>;
	workingDelay?: ReturnType<ExtensionContext["setTimeout"]>;
}

let runtime: Runtime | undefined;

function enabled(rt: Runtime): boolean {
	return rt.config.enabled && !rt.sessionOff;
}

function buildCatalog(pi: ExtensionAPI, ctx: ExtensionContext): Tip[] {
	const featured = CURATED.tips;
	const skills = skillTips(
		ctx.skills.map(skill => ({ name: skill.name, description: skill.description, hide: skill.hide })),
		runtime?.used ?? new Set(),
	);
	const commands = commandTips(pi.getCommands().map(command => ({ name: command.name, description: command.description })));
	const tools = rtIncludesTools() ? toolTips(pi.getAllTools().map(tool => ({ name: tool.name, description: tool.description }))) : [];
	const byKind: Record<string, Tip[]> = { omp: featured, skill: skills, command: commands, tool: tools };
	return runtime?.config.kinds.flatMap(kind => byKind[kind] ?? []) ?? [];
}

function rtIncludesTools(): boolean {
	return runtime?.config.kinds.includes("tool") ?? false;
}

function advance(ctx: ExtensionContext): void {
	const rt = runtime;
	if (!rt) return;
	const next = pickTip({ tips: rt.tips, state: rt.state, recent: rt.recent, rng: Math.random });
	if (!next) return;
	rt.current = next;
	rt.recent.push(next);
	if (rt.recent.length > 20) rt.recent.shift();
	rt.state = markSeen(rt.state, next);
	render(ctx);
	logEvent("debug", `showing ${next.id}`);
}

function render(ctx: ExtensionContext): void {
	const rt = runtime;
	const tip = rt?.current;
	if (!rt || !tip || rt.pinned || !enabled(rt)) return;
	const line = tipLine(tip);
	if (rt.config.surfaces.includes("widget")) {
		try {
			ctx.ui.setWidget("tips", tipWidgetLines(tip, rt.expanded), { placement: "aboveEditor" });
		} catch (error) {
			logEvent("warn", `setWidget: ${(error as Error).message}`);
		}
	}
	if (rt.config.surfaces.includes("status")) {
		try {
			ctx.ui.setStatus("tips", line);
		} catch (error) {
			logEvent("warn", `setStatus: ${(error as Error).message}`);
		}
	}
	if (rt.duringTurn && rt.config.surfaces.includes("working")) {
		try {
			ctx.ui.setWorkingMessage(line);
		} catch (error) {
			logEvent("warn", `setWorkingMessage: ${(error as Error).message}`);
		}
	}
}

function startTicker(ctx: ExtensionContext): void {
	const rt = runtime;
	if (!rt || rt.ticker) return;
	rt.ticker = ctx.setInterval(() => {
		if (enabled(rt) && !rt.pinned && !rt.expanded) advance(ctx);
	}, rt.config.rotateMs);
}

function stopTicker(ctx: ExtensionContext): void {
	const rt = runtime;
	if (!rt) return;
	if (rt.ticker) ctx.clearTimer(rt.ticker);
	if (rt.workingDelay) ctx.clearTimer(rt.workingDelay);
	rt.ticker = undefined;
	rt.workingDelay = undefined;
}

function restoreWorkingMessage(ctx: ExtensionContext): void {
	try {
		ctx.ui.setWorkingMessage();
	} catch (error) {
		logEvent("warn", `restore working message: ${(error as Error).message}`);
	}
}

function hideSurfaces(ctx: ExtensionContext): void {
	try {
		ctx.ui.setWidget("tips", undefined);
	} catch {}
	try {
		ctx.ui.setStatus("tips", undefined);
	} catch {}
	restoreWorkingMessage(ctx);
}

function start(pi: ExtensionAPI, ctx: ExtensionContext): void {
	if (ctx.agent.kind === "sub") return;

	const sessionId = ctx.sessionManager?.getSessionId?.();
	if (runtime && runtime.sessionId === sessionId) return;

	const { config, problem } = loadConfig();
	if (problem) logEvent("warn", problem);
	if (CURATED.problems.length > 0) logEvent("warn", `curated catalog: ${CURATED.problems.join("; ")}`);

	const rt: Runtime = {
		sessionId,
		config,
		tips: [],
		expanded: false,
		used: new Set(),
		recent: [],
		state: loadState(),
		pinned: false,
		sessionOff: process.env.OMP_TIPS === "off",
		duringTurn: false,
	};
	runtime = rt;
	rt.tips = buildCatalog(pi, ctx);

	if (ctx.hasUI) {
		try {
			const conflict = pi.getShortcutConflict("alt+t");
			if (conflict) logEvent("warn", `alt+t is taken (${conflict.kind}); /tips still works`);
		} catch (error) {
			logEvent("debug", `shortcut check: ${(error as Error).message}`);
		}
	}

	if (!enabled(rt)) {
		hideSurfaces(ctx);
		return;
	}
	logEvent("info", `started ${VERSION}: ${rt.tips.length} tips`);
	advance(ctx);
	startTicker(ctx);
}

function onTurnStart(ctx: ExtensionContext): void {
	const rt = runtime;
	if (!rt) return;
	rt.duringTurn = true;
	if (!enabled(rt) || !ctx.hasUI || !rt.config.surfaces.includes("working")) return;
	if (rt.workingDelay) ctx.clearTimer(rt.workingDelay);
	rt.workingDelay = ctx.setTimeout(() => {
		rt.workingDelay = undefined;
		render(ctx);
	}, rt.config.workingDelayMs);
}

function onTurnEnd(pi: ExtensionAPI, ctx: ExtensionContext): void {
	const rt = runtime;
	if (!rt) return;
	rt.duringTurn = false;
	if (rt.workingDelay) ctx.clearTimer(rt.workingDelay);
	rt.workingDelay = undefined;
	restoreWorkingMessage(ctx);
	saveState(rt.state);
	if (!enabled(rt)) return;
	rt.tips = buildCatalog(pi, ctx);
}

/** Skills count as used once the user calls them, so their tips leave rotation. */
function markSkillUse(text: string): void {
	const rt = runtime;
	if (!rt) return;
	for (const match of text.matchAll(/\/skill:([a-z0-9][a-z0-9._-]*)/gi)) {
		const name = match[1];
		if (name) rt.used.add(name.toLowerCase());
	}
}

function toggleExpanded(ctx: ExtensionContext): void {
	const rt = runtime;
	if (!rt) return;
	if (!enabled(rt)) rt.sessionOff = false;
	rt.expanded = !rt.expanded;
	if (!rt.current) advance(ctx);
	else render(ctx);
	ctx.ui.notify(rt.expanded ? "Tip expanded; alt+t collapses it" : "Tip collapsed", "info");
}

function detail(pi: ExtensionAPI, tip: Tip): void {
	pi.sendMessage({ customType: "omp-tips", content: detailBlock(tip), display: true });
}

function command(pi: ExtensionAPI, args: string, ctx: ExtensionContext): void {
	const rt = runtime;
	if (!rt) {
		ctx.ui.notify("omp-tips is not initialized in this session", "warning");
		return;
	}
	const [first, ...rest] = args.trim().split(/\s+/);
	const next = rest.join(" ");

	switch (first) {
		case "":
		case undefined: {
			const tip = rt.current ?? rt.recent.at(-1);
			if (!tip) return ctx.ui.notify("No tip yet. Try /tips next.", "info");
			detail(pi, tip);
			return;
		}
		case "next":
			advance(ctx);
			if (rt.current) detail(pi, rt.current);
			return;
		case "on":
			rt.sessionOff = false;
			if (rt.tips.length === 0) rt.tips = buildCatalog(pi, ctx);
			advance(ctx);
			startTicker(ctx);
			ctx.ui.notify("Tips on", "info");
			return;
		case "off":
			rt.sessionOff = true;
			hideSurfaces(ctx);
			ctx.ui.notify("Tips off for this session. /tips on or alt+t brings them back.", "info");
			return;
		case "pin":
			rt.pinned = !rt.pinned;
			if (!rt.pinned && rt.current) render(ctx);
			ctx.ui.notify(rt.pinned ? "Tip pinned" : "Tip unpinned", "info");
			return;
		case "mode": {
			const surfaces = next.split(/[,\s]+/).filter(Boolean);
			const allowed = surfaces.filter((s): s is Config["surfaces"][number] =>
				s === "widget" || s === "status" || s === "working",
			);
			if (allowed.length === 0 || allowed.length !== surfaces.length) {
				ctx.ui.notify("Usage: /tips mode widget|status|working (comma-separated)", "warning");
				return;
			}
			rt.config = { ...rt.config, surfaces: allowed };
			saveConfig(rt.config);
			if (!allowed.includes("widget")) ctx.ui.setWidget("tips", undefined);
			if (!allowed.includes("status")) ctx.ui.setStatus("tips", undefined);
			if (!allowed.includes("working")) restoreWorkingMessage(ctx);
			render(ctx);
			ctx.ui.notify(`Surfaces: ${allowed.join(", ")}`, "info");
			return;
		}
		case "expand":
			toggleExpanded(ctx);
			return;
		case "history":
			if (rt.recent.length === 0) return ctx.ui.notify("No tips shown yet", "info");
			pi.sendMessage({
				customType: "omp-tips",
				content: rt.recent.map((tip, index) => `${index + 1}. ${tipLine(tip)}`).join("\n"),
				display: true,
			});
			return;
		case "list": {
			const counts = new Map<string, number>();
			for (const tip of rt.tips) counts.set(tip.kind, (counts.get(tip.kind) ?? 0) + 1);
			const summary = [...counts].map(([kind, count]) => `${count} ${kind}`).join(", ");
			pi.sendMessage({
				customType: "omp-tips",
				content: `**omp-tips catalog**: ${rt.tips.length} tips (${summary})\n\n${rt.tips.map(tip => `- \`${tip.id}\``).join("\n")}`,
				display: true,
			});
			return;
		}
		case "reset":
			rt.state = { seen: {} };
			saveState(rt.state);
			ctx.ui.notify("Seen state cleared", "info");
			return;
		case "skill": {
			const wanted = next.toLowerCase();
			const tip = rt.tips.find(candidate => candidate.kind === "skill" && candidate.use === `/skill:${wanted}`);
			if (!tip) return ctx.ui.notify(`No skill tip for "${wanted}" in this session`, "warning");
			rt.current = tip;
			render(ctx);
			detail(pi, tip);
			return;
		}
		case "doctor": {
			const report = doctorReport({
				version: VERSION,
				hasUI: ctx.hasUI,
				mode: ctx.mode,
				surfaces: {
					widget: typeof ctx.ui.setWidget === "function",
					status: typeof ctx.ui.setStatus === "function",
					workingMessage: typeof ctx.ui.setWorkingMessage === "function",
				},
				skills: rt.tips.filter(tip => tip.kind === "skill").length,
				commands: rt.tips.filter(tip => tip.kind === "command").length,
			});
			pi.sendMessage({ customType: "omp-tips", content: ["```", report, "```"].join("\n"), display: true });
			return;
		}
		default: {
			const index = Number.parseInt(first, 10);
			if (Number.isInteger(index) && index > 0 && index <= rt.recent.length) {
				const tip = rt.recent[index - 1];
				if (tip) detail(pi, tip);
				return;
			}
			ctx.ui.notify("Usage: /tips [next|on|off|pin|history|list|reset|doctor|skill <name>|mode <surfaces>|<n>]", "info");
		}
	}
}

function safe(name: string, run: () => void, notify?: (message: string) => void): void {
	try {
		run();
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		logEvent("error", `${name}: ${message}`);
		notify?.(`omp-tips ${name} failed: ${message}. Run /tips doctor.`);
	}
}

export default function tipsExtension(pi: ExtensionAPI): void {
	pi.setLabel("Tips");
	logEvent("debug", `loaded from ${tipsDir()}`);

	pi.on("session_start", (_event, ctx) => safe("session_start", () => start(pi, ctx)));
	pi.on("turn_start", (_event, ctx) => safe("turn_start", () => onTurnStart(ctx)));
	pi.on("turn_end", (_event, ctx) => safe("turn_end", () => onTurnEnd(pi, ctx)));
	pi.on("agent_end", (_event, ctx) =>
		safe("agent_end", () => {
			const rt = runtime;
			if (!rt) return;
			rt.duringTurn = false;
			if (rt.workingDelay) ctx.clearTimer(rt.workingDelay);
			rt.workingDelay = undefined;
			restoreWorkingMessage(ctx);
			saveState(rt.state);
		}),
	);
	pi.on("input", (event, _ctx) => safe("input", () => markSkillUse(event.text)));
	pi.on("session_shutdown", (_event, ctx) =>
		safe("session_shutdown", () => {
			const rt = runtime;
			stopTicker(ctx);
			restoreWorkingMessage(ctx);
			if (rt) saveState(rt.state);
		}),
	);

	pi.registerCommand("tips", {
		description: "Show, rotate, pin, or configure omp-tips",
		handler: async (args, ctx) => safe("command", () => command(pi, args, ctx), message => ctx.ui.notify(message, "error")),
	});

	pi.registerShortcut("alt+t", {
		description: "Expand or collapse the current tip",
		handler: async ctx => safe("shortcut", () => toggleExpanded(ctx), message => ctx.ui.notify(message, "error")),
	});
}
