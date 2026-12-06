export type TipKind = "omp" | "skill" | "command" | "tool";

export interface Tip {
	id: string;
	kind: TipKind;
	text: string;
	detail: string;
	use?: string;
	doc?: string;
}

export interface SkillLike {
	name: string;
	description: string;
	hide?: boolean;
}

export interface CommandLike {
	name: string;
	description?: string;
}

export interface ToolLike {
	name: string;
	description?: string;
}

/** Longest rendered tip line. Leaves room for the prompt gutter on an 80-column terminal. */
export const MAX_TEXT = 78;

export function clip(value: string, max = MAX_TEXT): string {
	const text = value.replace(/\s+/g, " ").trim();
	if (text.length <= max) return text;
	return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function firstSentence(value: string): string {
	const text = value.replace(/\s+/g, " ").trim();
	const end = text.indexOf(". ");
	return end === -1 ? text : text.slice(0, end + 1);
}

const KINDS: readonly TipKind[] = ["omp", "skill", "command", "tool"];

function isTipKind(value: unknown): value is TipKind {
	return typeof value === "string" && (KINDS as readonly string[]).includes(value);
}

/** Parse the shipped catalog. Bad records are reported, never thrown. */
export function parseCurated(raw: unknown): { tips: Tip[]; problems: string[] } {
	const problems: string[] = [];
	const tips: Tip[] = [];
	if (!Array.isArray(raw)) return { tips, problems: ["catalog is not an array"] };
	const seen = new Set<string>();
	for (const [index, entry] of raw.entries()) {
		if (typeof entry !== "object" || entry === null) {
			problems.push(`entry ${index} is not an object`);
			continue;
		}
		const record = entry as Record<string, unknown>;
		const { id, kind, text, detail, use, doc } = record;
		if (typeof id !== "string" || id.length === 0) {
			problems.push(`entry ${index} has no id`);
			continue;
		}
		if (seen.has(id)) {
			problems.push(`duplicate id ${id}`);
			continue;
		}
		if (!isTipKind(kind) || typeof text !== "string" || typeof detail !== "string") {
			problems.push(`entry ${id} is missing kind, text, or detail`);
			continue;
		}
		seen.add(id);
		tips.push({
			id,
			kind,
			text: clip(text),
			detail,
			...(typeof use === "string" ? { use } : {}),
			...(typeof doc === "string" ? { doc } : {}),
		});
	}
	return { tips, problems };
}

/** Skills the session actually has, minus hidden ones and ones already used. */
export function skillTips(skills: readonly SkillLike[], used: ReadonlySet<string>): Tip[] {
	return skills
		.filter(skill => !skill.hide && skill.description.trim().length > 0 && !used.has(skill.name))
		.map(skill => ({
			id: `skill:${skill.name}`,
			kind: "skill" as const,
			text: clip(`skill ${skill.name}: ${firstSentence(skill.description)}`),
			detail: `${skill.description}\n\nRun it with \`/skill:${skill.name}\`.`,
			use: `/skill:${skill.name}`,
			doc: `skill://${skill.name}`,
		}));
}

export function commandTips(commands: readonly CommandLike[]): Tip[] {
	return commands
		.filter(
			command =>
				command.name !== "tips" &&
				!command.name.startsWith("skill:") &&
				(command.description?.trim().length ?? 0) > 0,
		)
		.map(command => ({
			id: `cmd:${command.name}`,
			kind: "command" as const,
			text: clip(`/${command.name}: ${firstSentence(command.description ?? "")}`),
			detail: `${command.description}\n\nRun it with \`/${command.name}\`.`,
			use: `/${command.name}`,
		}));
}

export function toolTips(tools: readonly ToolLike[]): Tip[] {
	return tools
		.filter(tool => (tool.description?.trim().length ?? 0) > 0)
		.map(tool => ({
			id: `tool:${tool.name}`,
			kind: "tool" as const,
			text: clip(`tool ${tool.name}: ${firstSentence(tool.description ?? "")}`),
			detail: `${tool.description}\n\nAsk the agent to use \`${tool.name}\`.`,
			use: tool.name,
		}));
}

export function tipLine(tip: Tip): string {
	return clip(`💡 ${tip.text}${tip.use ? `  → ${tip.use}` : ""}`);
}

/** Widget lines: one line collapsed, the full detail expanded. Ten lines is the widget cap. */
export function tipWidgetLines(tip: Tip, expanded: boolean): string[] {
	if (!expanded) return [tipLine(tip)];
	const lines = [`💡 ${tip.text}`, ""];
	for (const paragraph of tip.detail.split(/\n+/)) {
		if (paragraph.trim()) lines.push(clip(paragraph, 100));
	}
	if (tip.use) lines.push("", `Run: ${tip.use}`);
	if (tip.doc) lines.push(`More: ${tip.doc}`);
	return lines.slice(0, 10);
}

export function detailBlock(tip: Tip): string {
	const lines = [`**💡 ${tip.text}**`, "", tip.detail];
	if (tip.use) lines.push("", `Run: \`${tip.use}\``);
	if (tip.doc) lines.push("", `More: \`${tip.doc}\``);
	return lines.join("\n");
}
