import { configPath, loadConfig, logPath, recentErrors } from "./store.ts";

export interface DoctorInput {
	version: string;
	hasUI: boolean;
	mode: string | undefined;
	surfaces: { widget: boolean; status: boolean; workingMessage: boolean };
	skills: number;
	commands: number;
}

/** One block a user can paste into an issue. No prompts, no paths outside ~/.omp. */
export function doctorReport(input: DoctorInput): string {
	const { config, problem } = loadConfig();
	const errors = recentErrors();
	const lines = [
		`omp-tips ${input.version}`,
		`ui: ${input.hasUI ? "yes" : "no"} (mode: ${input.mode ?? "unknown"})`,
		`surfaces: widget=${input.surfaces.widget ? "yes" : "no"} status=${input.surfaces.status ? "yes" : "no"} working=${input.surfaces.workingMessage ? "yes" : "no"}`,
		`catalog: ${input.skills} skills, ${input.commands} commands`,
		`enabled: ${config.enabled} · surfaces: ${config.surfaces.join(",")} · kinds: ${config.kinds.join(",")}`,
		`timing: working after ${config.workingDelayMs}ms, rotate every ${config.rotateMs}ms`,
		`config: ${configPath()}${problem ? ` (problem: ${problem})` : ""}`,
		`log: ${logPath()}`,
		`OMP_TIPS: ${process.env.OMP_TIPS ?? "unset"}`,
	];
	if (errors.length === 0) lines.push("recent errors: none");
	else lines.push("recent errors:", ...errors.map(error => `  ${error}`));
	return lines.join("\n");
}
