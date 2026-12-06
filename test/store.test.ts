import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_CONFIG, configPath, loadConfig, loadState, logEvent, logPath, saveConfig, saveState } from "../src/store.ts";

let dir = "";
const previous = process.env.OMP_TIPS_DIR;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "omp-tips-"));
	process.env.OMP_TIPS_DIR = dir;
});

afterEach(() => {
	rmSync(dir, { recursive: true, force: true });
	if (previous === undefined) delete process.env.OMP_TIPS_DIR;
	else process.env.OMP_TIPS_DIR = previous;
});

describe("config", () => {
	test("missing file yields defaults", () => {
		expect(loadConfig()).toEqual({ config: DEFAULT_CONFIG });
	});

	test("corrupt file yields defaults and a problem, without throwing", () => {
		writeFileSync(configPath(), "{not json");
		const { config, problem } = loadConfig();
		expect(config).toEqual(DEFAULT_CONFIG);
		expect(problem).toContain("config.json");
	});

	test("invalid values fall back per field", () => {
		writeFileSync(
			configPath(),
			JSON.stringify({ enabled: false, surfaces: ["nope"], workingDelayMs: -5, rotateMs: "x", kinds: ["skill"] }),
		);
		const { config } = loadConfig();
		expect(config.enabled).toBe(false);
		expect(config.surfaces).toEqual(DEFAULT_CONFIG.surfaces);
		expect(config.workingDelayMs).toBe(DEFAULT_CONFIG.workingDelayMs);
		expect(config.rotateMs).toBe(DEFAULT_CONFIG.rotateMs);
		expect(config.kinds).toEqual(["skill"]);
	});

	test("round-trips through save", () => {
		saveConfig({ ...DEFAULT_CONFIG, surfaces: ["status"], rotateMs: 1000 });
		expect(loadConfig().config.surfaces).toEqual(["status"]);
		expect(loadConfig().config.rotateMs).toBe(1000);
	});
});

describe("state", () => {
	test("missing state is empty", () => {
		expect(loadState()).toEqual({ seen: {} });
	});

	test("round-trips seen counts and last id", () => {
		saveState({ seen: { a: 3, b: 1 }, lastId: "b" });
		expect(loadState()).toEqual({ seen: { a: 3, b: 1 }, lastId: "b" });
	});

	test("ignores junk fields", () => {
		writeFileSync(join(dir, "state.json"), JSON.stringify({ seen: { a: "x", b: 2 }, lastId: 7 }));
		expect(loadState()).toEqual({ seen: { b: 2 } });
	});
});

describe("log", () => {
	test("writes a line with level and message", () => {
		logEvent("info", "hello");
		const text = readFileSync(logPath(), "utf8");
		expect(text).toContain("info hello");
	});

	test("debug lines stay out unless OMP_TIPS=debug", () => {
		logEvent("debug", "hidden");
		expect(loadState()).toBeDefined();
		let text = "";
		try {
			text = readFileSync(logPath(), "utf8");
		} catch {}
		expect(text).not.toContain("hidden");

		process.env.OMP_TIPS = "debug";
		logEvent("debug", "shown");
		expect(readFileSync(logPath(), "utf8")).toContain("shown");
		delete process.env.OMP_TIPS;
	});
});
