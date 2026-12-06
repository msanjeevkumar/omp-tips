import type { Tip } from "./tips.ts";

export interface SeenState {
	seen: Record<string, number>;
	lastId?: string;
}

export interface PickInput {
	tips: readonly Tip[];
	state: SeenState;
	/** Tips shown this session, most recent last. */
	recent: readonly Tip[];
	rng: () => number;
}

/** How many picks a tip stays out of rotation. */
export const RECENT_WINDOW = 20;

/**
 * One weighted pick. Never the last id when another candidate exists, never an id from the
 * recent window while a fresh one remains, unseen tips weighted 3:1, and no two skill tips in a row.
 */
export function pickTip({ tips, state, recent, rng }: PickInput): Tip | undefined {
	if (tips.length === 0) return undefined;

	const last = recent.at(-1) ?? (state.lastId ? tips.find(tip => tip.id === state.lastId) : undefined);

	let pool = tips.filter(tip => tip.id !== last?.id);
	if (pool.length === 0) pool = [...tips];

	const window = new Set(recent.slice(-RECENT_WINDOW).map(tip => tip.id));
	const fresh = pool.filter(tip => !window.has(tip.id));
	if (fresh.length > 0) pool = fresh;

	if (last?.kind === "skill") {
		const nonSkill = pool.filter(tip => tip.kind !== "skill");
		if (nonSkill.length > 0) pool = nonSkill;
	}

	const weights = pool.map(tip => ((state.seen[tip.id] ?? 0) === 0 ? 3 : 1));
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	let point = rng() * total;
	for (const [index, tip] of pool.entries()) {
		point -= weights[index] ?? 1;
		if (point <= 0) return tip;
	}
	return pool[pool.length - 1];
}

export function markSeen(state: SeenState, tip: Tip): SeenState {
	return {
		seen: { ...state.seen, [tip.id]: (state.seen[tip.id] ?? 0) + 1 },
		lastId: tip.id,
	};
}
