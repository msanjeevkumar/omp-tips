import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { SeenState } from "./picker.ts";
import type { TipKind } from "./tips.ts";

export type Surface = "widget" | "status" | "working";

export interface Config {
	enabled: boolean;
	surfaces: Surface[];
	workingDelayMs: number;
	rotateMs: number;
	kinds: TipKind[];
}

export const DEFAULT_CONFIG: Config = {
	enabled: true,
	surfaces: ["widget", "working"],
	workingDelayMs: 5000,
	rotateMs: 15000,
	kinds: ["omp", "skill", "command"],
};

const SURFACES: readonly Surface[] = ["widget", "status", "working"];
const KINDS: readonly TipKind[] = ["omp", "skill", "command", "tool"];
const LOG_CAP_BYTES = 256 * 1024;
const MAX_ERRORS = 5;

const lastErrors: string[] = [];

/** `OMP_TIPS_DIR` exists so tests and throwaway profiles never touch the real state. */
export function tipsDir(): string {
	return process.env.OMP_TIPS_DIR ?? join(homedir(), ".omp", "tips");
}

export function configPath(): string {
	return join(tipsDir(), "config.json");
}

export function statePath(): string {
	return join(tipsDir(), "state.json");
}

export function logPath(): string {
	return join(tipsDir(), "logs", "tips.log");
}

export function recentErrors(): readonly string[] {
	return lastErrors;
}

function ensureDir(path: string): void {
	mkdirSync(path, { recursive: true });
}

function readJson(path: string): { value: unknown; problem?: string } {
	if (!existsSync(path)) return { value: undefined };
	try {
		return { value: JSON.parse(readFileSync(path, "utf8")) };
	} catch (error) {
		return { value: undefined, problem: `${path}: ${(error as Error).message}` };
	}
}

/** Config from disk, defaults for anything missing or invalid. A broken file never throws. */
export function loadConfig(): { config: Config; problem?: string } {
	const { value, problem } = readJson(configPath());
	if (problem) return { config: { ...DEFAULT_CONFIG }, problem };
	if (typeof value !== "object" || value === null) return { config: { ...DEFAULT_CONFIG } };
	const raw = value as Record<string, unknown>;

	const surfaces = Array.isArray(raw.surfaces)
		? raw.surfaces.filter((s): s is Surface => SURFACES.includes(s as Surface))
		: DEFAULT_CONFIG.surfaces;
	const kinds = Array.isArray(raw.kinds)
		? raw.kinds.filter((k): k is TipKind => KINDS.includes(k as TipKind))
		: DEFAULT_CONFIG.kinds;

	return {
		config: {
			enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_CONFIG.enabled,
			surfaces: surfaces.length > 0 ? surfaces : DEFAULT_CONFIG.surfaces,
			workingDelayMs: positive(raw.workingDelayMs, DEFAULT_CONFIG.workingDelayMs),
			rotateMs: Math.max(1000, positive(raw.rotateMs, DEFAULT_CONFIG.rotateMs)),
			kinds: kinds.length > 0 ? kinds : DEFAULT_CONFIG.kinds,
		},
	};
}

function positive(value: unknown, fallback: number): number {
	return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export function saveConfig(config: Config): void {
	try {
		ensureDir(tipsDir());
		writeFileSync(configPath(), `${JSON.stringify(config, null, "\t")}\n`);
	} catch (error) {
		logEvent("error", `saveConfig: ${(error as Error).message}`);
	}
}

export function loadState(): SeenState {
	const { value } = readJson(statePath());
	if (typeof value !== "object" || value === null) return { seen: {} };
	const raw = value as Record<string, unknown>;
	const seen: Record<string, number> = {};
	if (typeof raw.seen === "object" && raw.seen !== null) {
		for (const [id, count] of Object.entries(raw.seen)) {
			if (typeof count === "number" && Number.isFinite(count)) seen[id] = count;
		}
	}
	return { seen, ...(typeof raw.lastId === "string" ? { lastId: raw.lastId } : {}) };
}

export function saveState(state: SeenState): void {
	try {
		ensureDir(tipsDir());
		writeFileSync(statePath(), `${JSON.stringify(state, null, "\t")}\n`);
	} catch (error) {
		logEvent("error", `saveState: ${(error as Error).message}`);
	}
}

/** Append one line. Rotates once at the cap; the log is for support, not history. */
export function logEvent(level: "info" | "warn" | "error" | "debug", message: string): void {
	const line = `${new Date().toISOString()} ${level} ${message}`;
	if (level === "warn" || level === "error") {
		lastErrors.push(line);
		if (lastErrors.length > MAX_ERRORS) lastErrors.shift();
	}
	if (process.env.OMP_TIPS === "off") return;
	if (level === "debug" && process.env.OMP_TIPS !== "debug") return;
	try {
		const file = logPath();
		ensureDir(join(tipsDir(), "logs"));
		if (existsSync(file) && statSync(file).size > LOG_CAP_BYTES) renameSync(file, `${file}.1`);
		appendFileSync(file, `${line}\n`);
	} catch {
		// A failed log write must never break the agent.
	}
}
