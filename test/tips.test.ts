import { describe, expect, test } from "bun:test";
import { MAX_TEXT, clip, commandTips, detailBlock, firstSentence, parseCurated, skillTips, tipLine, tipWidgetLines } from "../src/tips.ts";

describe("clip", () => {
	test("keeps short text and collapses whitespace", () => {
		expect(clip("  a   b ")).toBe("a b");
	});
	test("cuts at the limit with an ellipsis", () => {
		const out = clip("x".repeat(MAX_TEXT + 10));
		expect(out.length).toBe(MAX_TEXT);
		expect(out.endsWith("…")).toBe(true);
	});
});

test("firstSentence stops at the first sentence boundary", () => {
	expect(firstSentence("One thing. Two things.")).toBe("One thing.");
	expect(firstSentence("No boundary here")).toBe("No boundary here");
});

describe("parseCurated", () => {
	test("accepts a well formed record", () => {
		const { tips, problems } = parseCurated([
			{ id: "a", kind: "omp", text: "hello", detail: "why" },
		]);
		expect(problems).toEqual([]);
		expect(tips[0]?.id).toBe("a");
	});

	test("reports bad records instead of throwing", () => {
		const { tips, problems } = parseCurated([
			null,
			{ id: "a", kind: "nope", text: "t", detail: "d" },
			{ id: "a", kind: "omp", text: "t", detail: "d" },
			{ id: "a", kind: "omp", text: "t", detail: "d" },
		]);
		expect(tips.map(tip => tip.id)).toEqual(["a"]);
		expect(problems.length).toBe(3);
	});

	test("rejects a non-array", () => {
		expect(parseCurated({}).problems).toEqual(["catalog is not an array"]);
	});
});

describe("skillTips", () => {
	const skills = [
		{ name: "arena", description: "Run candidates in parallel. Then pick." },
		{ name: "hidden", description: "Should not appear", hide: true },
		{ name: "empty", description: "   " },
	];

	test("builds a tip with the real name and call", () => {
		const [tip] = skillTips(skills, new Set());
		expect(tip?.id).toBe("skill:arena");
		expect(tip?.text).toContain("skill arena:");
		expect(tip?.use).toBe("/skill:arena");
		expect(tip?.doc).toBe("skill://arena");
	});

	test("skips hidden, empty, and already used skills", () => {
		expect(skillTips(skills, new Set(["arena"]))).toEqual([]);
	});
});

test("commandTips skips the tips command and skill wrappers", () => {
	const tips = commandTips([
		{ name: "tips", description: "self" },
		{ name: "skill:arena", description: "duplicate of a skill tip" },
		{ name: "context", description: "Show context use" },
	]);
	expect(tips.map(tip => tip.id)).toEqual(["cmd:context"]);
});

test("tipLine stays within the width budget and carries the call", () => {
	const line = tipLine({ id: "x", kind: "omp", text: "hello", detail: "d", use: "/tips list" });
	expect(line.startsWith("💡 hello")).toBe(true);
	expect(line).toContain("/tips list");
	expect(line.length).toBeLessThanOrEqual(MAX_TEXT);
});

test("detailBlock includes use and doc when present", () => {
	const block = detailBlock({ id: "x", kind: "skill", text: "t", detail: "d", use: "/skill:x", doc: "skill://x" });
	expect(block).toContain("Run: `/skill:x`");
	expect(block).toContain("More: `skill://x`");
});

test("tipWidgetLines collapses to one line and expands to the detail", () => {
	const tip = { id: "x", kind: "omp" as const, text: "hello", detail: "line one.\nline two.", use: "/tips", doc: "https://x" };
	expect(tipWidgetLines(tip, false)).toEqual([tipLine(tip)]);
	const expanded = tipWidgetLines(tip, true);
	expect(expanded[0]).toBe("💡 hello");
	expect(expanded).toContain("line one.");
	expect(expanded).toContain("Run: /tips");
	expect(expanded).toContain("More: https://x");
	expect(expanded.length).toBeLessThanOrEqual(10);
});
