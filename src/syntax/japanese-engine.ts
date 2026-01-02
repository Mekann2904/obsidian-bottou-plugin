// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/syntax/japanese-engine.ts
// External Japanese tokenization using local binaries.
// It exists to integrate MeCab for higher accuracy POS tagging.
// Related files: src/syntax/extension.ts, src/syntax/lexicon.ts, src/settings.ts

import type { FocusFadeSettings } from "../settings";
import { isJapaneseWeakVerb } from "./lexicon";

declare const require: NodeRequire | undefined;

export type JapanesePos =
	| "noun"
	| "verb"
	| "adjective"
	| "adverb"
	| "conjunction"
	| "weak-verb";

export type JapaneseToken = {
	from: number;
	to: number;
	pos: JapanesePos;
	surface: string;
};

type EngineToken = {
	surface: string;
	posLabel: string;
	features: string[];
};

export function shouldUseExternalJapaneseEngine(
	settings: FocusFadeSettings
): boolean {
	return (
		settings.syntaxHighlightEnabled &&
		settings.syntaxHighlightJapanese &&
		settings.syntaxHighlightJapaneseEngine !== "heuristic" &&
		isDesktopRuntime()
	);
}

export async function analyzeJapaneseText(
	text: string,
	settings: FocusFadeSettings
): Promise<JapaneseToken[]> {
	if (!shouldUseExternalJapaneseEngine(settings)) {
		return [];
	}

	if (settings.syntaxHighlightJapaneseEngine === "mecab") {
		return analyzeWithMeCab(text, settings);
	}

	return [];
}

async function analyzeWithMeCab(
	text: string,
	settings: FocusFadeSettings
): Promise<JapaneseToken[]> {
	const mecabPath = settings.mecabPath.trim() || "mecab";
	const modes = [
		{ label: "default", args: buildMeCabArgs(settings.mecabDictionaryPath) },
		{ label: "chasen", args: buildMeCabFallbackArgs(settings.mecabDictionaryPath) },
	];

	let hadOutput = false;

	for (const mode of modes) {
		const result = await runCommand(mecabPath, mode.args, text);
		if (result.stdout.trim()) {
			hadOutput = true;
		}

		if (result.stderr.trim() && !result.stdout.trim()) {
			const stderr = result.stderr.trim();
			if (stderr.includes("unkown format type")) {
				continue;
			}
			throw new Error(stderr);
		}

		const tokens = parseEngineOutput(result.stdout);
		if (tokens.length > 0) {
			return mapTokensToText(text, tokens);
		}
	}

	if (!hadOutput && text.trim()) {
		throw new Error("MeCab returned no output.");
	}

	throw new Error(
		"MeCab output format is unsupported. Update mecabrc or install standard writers."
	);
}

function buildMeCabArgs(dictionaryPath: string): string[] {
	const args: string[] = [];
	const trimmedDict = normalizeDictionaryPath(dictionaryPath.trim());

	if (trimmedDict) {
		args.push("-d", trimmedDict);
	}

	return args;
}

function buildMeCabFallbackArgs(dictionaryPath: string): string[] {
	const args: string[] = [];
	const trimmedDict = normalizeDictionaryPath(dictionaryPath.trim());

	if (trimmedDict) {
		args.push("-d", trimmedDict);
	}

	args.push("-O", "chasen");

	return args;
}

async function runCommand(
	command: string,
	args: string[],
	input: string
): Promise<{ stdout: string; stderr: string }> {
	const requireFn =
		typeof require === "function"
			? require
			: (globalThis as { require?: NodeRequire }).require;
	if (!requireFn) {
		throw new Error("Node require is unavailable in this runtime.");
	}

	const { spawn } = requireFn("child_process") as typeof import("child_process");

	return new Promise((resolve, reject) => {
		const process = spawn(command, args, { stdio: ["pipe", "pipe", "pipe"] });
		let stdout = "";
		let stderr = "";

		process.on("error", (err) => {
			reject(err);
		});

		process.stdout.on("data", (chunk) => {
			stdout += chunk.toString();
		});

		process.stderr.on("data", (chunk) => {
			stderr += chunk.toString();
		});

		process.on("close", (code) => {
			if (code === 0) {
				resolve({ stdout, stderr });
			} else {
				reject(new Error(stderr || `exit ${code}`));
			}
		});

		process.stdin.write(input);
		process.stdin.end();
	});
}

function parseEngineOutput(output: string): EngineToken[] {
	const tokens: EngineToken[] = [];
	const lines = output.split(/\r?\n/);

	for (const line of lines) {
		if (!line || line === "EOS") {
			continue;
		}

		const token = parseMecabLine(line);
		if (token) {
			tokens.push(token);
		}
	}

	return tokens;
}

function mapTokensToText(text: string, tokens: EngineToken[]): JapaneseToken[] {
	const mapped: JapaneseToken[] = [];
	let cursor = 0;

	for (const token of tokens) {
		if (!token.surface) {
			continue;
		}

		const index = text.indexOf(token.surface, cursor);
		if (index === -1) {
			continue;
		}

		const pos = classifyJapaneseToken(token);
		if (!pos) {
			cursor = index + token.surface.length;
			continue;
		}

		mapped.push({
			from: index,
			to: index + token.surface.length,
			pos,
			surface: token.surface,
		});

		cursor = index + token.surface.length;
	}

	return mapped;
}

function classifyJapaneseToken(token: EngineToken): JapanesePos | null {
	const label = token.posLabel;
	const features = token.features;
	const surface = token.surface;

	if (label === "接続詞") {
		return "conjunction";
	}

	if (label === "副詞") {
		return "adverb";
	}

	if (label === "形容詞") {
		return "adjective";
	}

	if (label === "名詞") {
		return "noun";
	}

	if (label === "動詞" || label === "助動詞") {
		if (isWeakVerbCandidate(surface, features)) {
			return "weak-verb";
		}
		return "verb";
	}

	return null;
}

function isWeakVerbCandidate(surface: string, features: string[]): boolean {
	if (isJapaneseWeakVerb(surface)) {
		return true;
	}

	for (const feature of features) {
		if (isJapaneseWeakVerb(feature)) {
			return true;
		}
	}

	return false;
}

function parseMecabLine(line: string): EngineToken | null {
	if (line.includes("\t")) {
		const columns = line.split("\t");
		const surface = columns[0]?.trim() ?? "";
		const featureText = columns[1]?.trim() ?? "";
		if (!surface || !featureText) {
			return null;
		}

		const features = featureText.split(",");
		const posLabel = features[0] ?? featureText;
		return { surface, posLabel, features };
	}

	const chasen = line.trim().split(/\s+/);
	if (chasen.length >= 4) {
		const surface = chasen[0] ?? "";
		const posLabel = chasen[3] ?? "";
		if (!surface || !posLabel) {
			return null;
		}

		return { surface, posLabel, features: chasen };
	}

	return null;
}

function normalizeDictionaryPath(pathValue: string): string {
	if (!pathValue) {
		return "";
	}

	if (pathValue.endsWith(".dic")) {
		const requireFn =
			typeof require === "function"
				? require
				: (globalThis as { require?: NodeRequire }).require;
		const path = requireFn
			? (requireFn("path") as typeof import("path"))
			: null;
		return path ? path.dirname(pathValue) : pathValue;
	}

	return pathValue;
}

function looksLikeWakati(output: string): boolean {
	if (!output.trim()) {
		return false;
	}

	if (output.includes("\t")) {
		return false;
	}

	const lines = output.split(/\r?\n/).filter((line) => line && line !== "EOS");
	if (lines.length === 0) {
		return false;
	}

	return lines.some((line) => line.includes(" "));
}

function isDesktopRuntime(): boolean {
	if (typeof process === "undefined") {
		return false;
	}

	return Boolean((process as { versions?: { electron?: string } }).versions?.electron);
}
