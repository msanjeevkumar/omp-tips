import { describe, expect, test } from "bun:test";
import { RECENT_WINDOW, markSeen, pickTip } from "../src/picker.ts";
import type { Tip } from "../src/tips.ts";

const tip = (id: string, kind: Tip["kind"] = "omp"): Tip => ({ id, kind, text: id, detail: id });

/** Deterministic rng cycling through fixed points. */
function sequence(values: number[]): () => number {
	let i = 0;
	return () => values[i++ % values.length] ?? 0;
}

describe("pickTip", () => {
	test("returns undefined for an empty catalog", () => {
		expect(pickTip({ tips: [], state: { seen: {} }, recent: [], rng: () => 0.5 })).toBeUndefined();
	});

	test("never repeats the previous id when another candidate exists", () => {
		const tips = [tip("a"), tip("b")];
		for (let i = 0; i < 20; i++) {
			const picked = pickTip({ tips, state: { seen: {}, lastId: "a" }, recent: [], rng: () => i / 20 });
			expect(picked?.id).toBe("b");
		}
	});

	test("avoids two skill tips in a row", () => {
		const tips = [tip("s1", "skill"), tip("s2", "skill"), tip("o1", "omp")];
		const picked = pickTip({
			tips,
			state: { seen: {} },
			recent: [tip("s1", "skill")],
			rng: () => 0.99,
		});
		expect(picked?.id).toBe("o1");
	});

	test("can still show a skill when only skills remain", () => {
		const tips = [tip("s1", "skill"), tip("s2", "skill")];
		const picked = pickTip({ tips, state: { seen: {} }, recent: [tip("s1", "skill")], rng: () => 0.5 });
		expect(picked?.id).toBe("s2");
	});

	test("prefers unseen tips over seen ones", () => {
		const tips = [tip("seen"), tip("fresh")];
		// rng 0.5: weights [1, 3] total 4 -> point 2 lands past the first weight, on the fresh tip.
		const picked = pickTip({ tips, state: { seen: { seen: 4 } }, recent: [], rng: () => 0.5 });
		expect(picked?.id).toBe("fresh");
	});

	test("leaves the recent window before repeating anything", () => {
		const tips = ["a", "b", "c"].map(id => tip(id));
		const recent = ["a", "b"].map(id => tip(id));
		const seenIds = new Set<string>();
		for (let i = 0; i < 50; i++) {
			const picked = pickTip({ tips, state: { seen: {} }, recent, rng: () => (i % 10) / 10 });
			if (picked) seenIds.add(picked.id);
		}
		expect(seenIds.has("c")).toBe(true);
	});

	test("visits every id when picks continue", () => {
		const tips = ["a", "b", "c", "d"].map(id => tip(id));
		const state = { seen: {} as Record<string, number>, lastId: undefined as string | undefined };
		const recent: Tip[] = [];
		let seed = 7;
		const rng = () => {
			seed = (seed * 1103515245 + 12345) % 2147483648;
			return seed / 2147483648;
		};
		for (let i = 0; i < RECENT_WINDOW * 4; i++) {
			const picked = pickTip({ tips, state, recent, rng });
			expect(picked).toBeDefined();
			if (!picked) break;
			Object.assign(state, markSeen(state, picked));
			recent.push(picked);
		}
		expect(new Set(recent.map(t => t.id)).size).toBe(tips.length);
	});
});

test("markSeen counts picks and records the last id", () => {
	const state = markSeen({ seen: { a: 1 } }, tip("a"));
	expect(state.seen.a).toBe(2);
	expect(state.lastId).toBe("a");
});
