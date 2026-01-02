// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/syntax/extension.ts
// CodeMirror extension that highlights parts of speech in plain text.
// It exists to provide an iA Writer style syntax highlight in Obsidian.
// Related files: src/syntax/lexicon.ts, src/settings.ts, styles.css

import { RangeSetBuilder, type Text } from "@codemirror/state";
import {
	Decoration,
	DecorationSet,
	EditorView,
	ViewPlugin,
	type ViewUpdate,
} from "@codemirror/view";
import { Notice } from "obsidian";
import type { FocusFadeSettings } from "../settings";
import type { SettingsBus } from "../utils/settings-bus";
import {
	analyzeJapaneseText,
	shouldUseExternalJapaneseEngine,
	type JapaneseToken,
} from "./japanese-engine";
import {
	getConjunctionPhrases,
	isAdjective,
	isAdverb,
	isConjunctionWord,
	isJapaneseAdjective,
	isJapaneseAdverb,
	isJapaneseConjunction,
	isJapaneseNoun,
	isJapaneseVerb,
	isJapaneseWeakVerb,
	isNoun,
	isVerb,
	isWeakVerb,
} from "./lexicon";

export interface SyntaxHighlightApi {
	getSettings(): FocusFadeSettings;
	settingsBus: SettingsBus;
}

type WordToken = {
	value: string;
	from: number;
	to: number;
};

type DecorationSpec = {
	from: number;
	to: number;
	className: string;
};

const WORD_REGEX =
	/[A-Za-z][A-Za-z'-]*|[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fffー]+/g;
const INLINE_CODE_REGEX = /`+[^`]*`+/g;
const FENCE_LINE_REGEX = /^\s*([`~]{3,})(.*)$/;
const PROPER_NOUN_EXCEPTIONS = new Set(["the", "a", "an"]);

export function createSyntaxHighlightExtension(api: SyntaxHighlightApi) {
	return ViewPlugin.fromClass(
		class SyntaxHighlightViewPlugin {
			decorations: DecorationSet;
			private unsubscribe: () => void;
			private view: EditorView;
			private externalTokens: JapaneseToken[] = [];
			private pendingTimeout: number | null = null;
			private requestId = 0;
			private lastErrorMessage: string | null = null;
			private lastErrorAt = 0;
			private externalFailed = false;

			constructor(view: EditorView) {
				this.view = view;
				this.decorations = buildDecorations(view, api.getSettings());
				this.scheduleExternalAnalysis();

				this.unsubscribe = api.settingsBus.on(() => {
					this.decorations = buildDecorations(
						view,
						api.getSettings(),
						this.externalTokens,
						this.externalFailed
					);
					this.scheduleExternalAnalysis();
					this.view.dispatch({ userEvent: "syntax-highlight-settings" });
				});
			}

			update(update: ViewUpdate): void {
				this.view = update.view;
				if (update.docChanged || update.viewportChanged || update.selectionSet) {
					this.decorations = buildDecorations(
						update.view,
						api.getSettings(),
						this.externalTokens,
						this.externalFailed
					);
					this.scheduleExternalAnalysis();
				}
			}

			destroy(): void {
				if (this.pendingTimeout !== null) {
					window.clearTimeout(this.pendingTimeout);
				}
				this.unsubscribe();
			}

			private scheduleExternalAnalysis(): void {
				const settings = api.getSettings();
				if (!shouldUseExternalJapaneseEngine(settings)) {
					this.externalTokens = [];
					this.externalFailed = false;
					return;
				}

				if (this.pendingTimeout !== null) {
					window.clearTimeout(this.pendingTimeout);
				}

				const requestId = (this.requestId += 1);
				const text = this.view.state.doc.toString();

				this.pendingTimeout = window.setTimeout(() => {
					void analyzeJapaneseText(text, settings)
						.then((tokens) => {
							if (requestId !== this.requestId) {
								return;
							}

							this.externalTokens = tokens;
							this.externalFailed = false;
							this.decorations = buildDecorations(
								this.view,
								settings,
								this.externalTokens,
								this.externalFailed
							);
							this.view.dispatch({ userEvent: "syntax-highlight-external" });
						})
						.catch((error) => {
							if (requestId !== this.requestId) {
								return;
							}
							this.externalTokens = [];
							this.externalFailed = true;
							this.decorations = buildDecorations(
								this.view,
								settings,
								this.externalTokens,
								this.externalFailed
							);
							this.reportExternalError(error);
						});
				}, 200);
			}

			private reportExternalError(error: unknown): void {
				const message =
					error instanceof Error
						? error.message
						: "Japanese engine failed.";
				const now = Date.now();

				if (this.lastErrorMessage === message && now - this.lastErrorAt < 30000) {
					return;
				}

				this.lastErrorMessage = message;
				this.lastErrorAt = now;

				new Notice(`MeCab エラー: ${message}（簡易判定に切替）`);
				console.error("MeCab error:", error);
			}
		},
		{
			decorations: (plugin) => plugin.decorations,
		}
	);
}

function buildDecorations(
	view: EditorView,
	settings: FocusFadeSettings,
	externalTokens: JapaneseToken[] = [],
	externalFailed = false
): DecorationSet {
	if (!settings.syntaxHighlightEnabled) {
		return Decoration.none;
	}

	const builder = new RangeSetBuilder<Decoration>();
	const phrases = getConjunctionPhrases();
	const useExternalJapanese = shouldUseExternalJapaneseEngine(settings);
	const allowJapaneseHeuristics = !useExternalJapanese || externalFailed;
	const externalByLine = useExternalJapanese
		? groupTokensByLine(view.state.doc, externalTokens)
		: new Map<number, JapaneseToken[]>();

	for (const range of view.visibleRanges) {
		let line = view.state.doc.lineAt(range.from);
		let inFence = isLineInsideFence(view.state.doc, line.number);

		while (true) {
			const lineText = line.text;

			if (isFenceLine(lineText)) {
				inFence = !inFence;
			} else if (!inFence) {
				const specs = getLineDecorations(
					lineText,
					line.from,
					settings,
					phrases,
					allowJapaneseHeuristics
				);
				const lineSpecs = [...specs];

				if (useExternalJapanese) {
					const tokens = externalByLine.get(line.number) ?? [];
					const inlineSpans = getInlineCodeSpans(lineText);
					for (const token of tokens) {
						const localFrom = token.from - line.from;
						const localTo = token.to - line.from;
						if (isInsideSpan(localFrom, localTo, inlineSpans)) {
							continue;
						}

						const className = getClassNameForExternalToken(
							token,
							settings
						);
						if (!className) {
							continue;
						}

						lineSpecs.push({
							from: token.from,
							to: token.to,
							className,
						});
					}
				}

				lineSpecs
					.sort((a, b) => (a.from - b.from) || (a.to - b.to))
					.forEach((spec) => {
						builder.add(
							spec.from,
							spec.to,
							Decoration.mark({ class: spec.className })
						);
					});
			}

			if (line.to >= range.to || line.number >= view.state.doc.lines) {
				break;
			}

			line = view.state.doc.line(line.number + 1);
		}
	}

	return builder.finish();
}

function getLineDecorations(
	text: string,
	lineStart: number,
	settings: FocusFadeSettings,
	phrases: string[][],
	allowJapaneseHeuristics: boolean
): DecorationSpec[] {
	const decorations: DecorationSpec[] = [];
	const tokens = getWordTokens(text);
	const inlineCodeSpans = getInlineCodeSpans(text);
	const phraseMarks = markConjunctionPhrases(tokens, phrases);

	// Quick heuristic pass. Keep it simple and fast for live typing.
	for (let index = 0; index < tokens.length; index += 1) {
		const token = tokens[index];
		if (!token) {
			continue;
		}

		if (isInsideSpan(token.from, token.to, inlineCodeSpans)) {
			continue;
		}

		const lower = token.value.toLowerCase();
		const previous = tokens[index - 1]?.value.toLowerCase() ?? null;
		const className = resolveClassName(
			lower,
			token.value,
			previous,
			phraseMarks[index] === true,
			settings,
			allowJapaneseHeuristics
		);

		if (!className) {
			continue;
		}

		decorations.push({
			from: lineStart + token.from,
			to: lineStart + token.to,
			className,
		});
	}

	return decorations;
}

function resolveClassName(
	lower: string,
	raw: string,
	previous: string | null,
	isPhraseConjunction: boolean,
	settings: FocusFadeSettings,
	allowJapaneseHeuristics: boolean
): string | null {
	if (isJapaneseWord(raw)) {
		if (!allowJapaneseHeuristics) {
			return null;
		}
		if (!settings.syntaxHighlightJapanese) {
			return null;
		}

		if (settings.syntaxHighlightConjunctions && isJapaneseConjunction(raw)) {
			return "syntax-conjunction";
		}

		if (settings.syntaxHighlightWeakVerbs && isJapaneseWeakVerb(raw)) {
			return "syntax-weak-verb";
		}

		if (settings.syntaxHighlightAdverbs && isJapaneseAdverb(raw)) {
			return "syntax-adverb";
		}

		if (settings.syntaxHighlightAdjectives && isJapaneseAdjective(raw)) {
			return "syntax-adjective";
		}

		if (settings.syntaxHighlightVerbs && isJapaneseVerb(raw)) {
			return "syntax-verb";
		}

		if (settings.syntaxHighlightNouns && isJapaneseNoun(raw)) {
			return "syntax-noun";
		}

		return null;
	}

	if (!isAsciiWord(raw)) {
		return null;
	}

	if (
		settings.syntaxHighlightConjunctions &&
		(isPhraseConjunction || isConjunctionWord(lower))
	) {
		return "syntax-conjunction";
	}

	if (settings.syntaxHighlightWeakVerbs && isWeakVerb(lower)) {
		return "syntax-weak-verb";
	}

	if (settings.syntaxHighlightAdverbs && isAdverb(lower)) {
		return "syntax-adverb";
	}

	if (settings.syntaxHighlightAdjectives && isAdjective(lower)) {
		return "syntax-adjective";
	}

	if (settings.syntaxHighlightVerbs && isVerb(lower)) {
		return "syntax-verb";
	}

	if (settings.syntaxHighlightNouns && isNoun(lower, previous)) {
		return "syntax-noun";
	}

	if (
		settings.syntaxHighlightNouns &&
		isProperNoun(raw) &&
		!PROPER_NOUN_EXCEPTIONS.has(lower)
	) {
		return "syntax-noun";
	}

	return null;
}

function getWordTokens(text: string): WordToken[] {
	const tokens: WordToken[] = [];
	for (const match of text.matchAll(WORD_REGEX)) {
		if (match.index === undefined) {
			continue;
		}

		const value = match[0];
		if (!value) {
			continue;
		}

		tokens.push({
			value,
			from: match.index,
			to: match.index + value.length,
		});
	}

	return tokens;
}

function getInlineCodeSpans(text: string): Array<[number, number]> {
	const spans: Array<[number, number]> = [];
	for (const match of text.matchAll(INLINE_CODE_REGEX)) {
		if (match.index === undefined) {
			continue;
		}

		const value = match[0];
		if (!value) {
			continue;
		}

		spans.push([match.index, match.index + value.length]);
	}

	return spans;
}

function isInsideSpan(
	from: number,
	to: number,
	spans: Array<[number, number]>
): boolean {
	for (const span of spans) {
		if (from >= span[0] && to <= span[1]) {
			return true;
		}
	}

	return false;
}

function markConjunctionPhrases(
	tokens: WordToken[],
	phrases: string[][]
): boolean[] {
	const marks = new Array(tokens.length).fill(false);
	const lower = tokens.map((token) => token.value.toLowerCase());

	// Mark multi-word conjunction phrases first to avoid partial matches.
	for (const phrase of phrases) {
		for (let index = 0; index <= tokens.length - phrase.length; index += 1) {
			let matches = true;
			for (let offset = 0; offset < phrase.length; offset += 1) {
				if (lower[index + offset] !== phrase[offset]) {
					matches = false;
					break;
				}
			}

			if (!matches) {
				continue;
			}

			for (let offset = 0; offset < phrase.length; offset += 1) {
				marks[index + offset] = true;
			}
		}
	}

	return marks;
}

function isAsciiWord(value: string): boolean {
	return /^[A-Za-z]/.test(value);
}

function isProperNoun(value: string): boolean {
	return /^[A-Z]/.test(value);
}

function isJapaneseWord(value: string): boolean {
	return /[\u3040-\u309f\u30a0-\u30ff\u4e00-\u9fff]/.test(value);
}

function groupTokensByLine(
	doc: Text,
	tokens: JapaneseToken[]
): Map<number, JapaneseToken[]> {
	const map = new Map<number, JapaneseToken[]>();

	for (const token of tokens) {
		const line = doc.lineAt(token.from);
		const list = map.get(line.number);
		if (list) {
			list.push(token);
		} else {
			map.set(line.number, [token]);
		}
	}

	return map;
}

function getClassNameForExternalToken(
	token: JapaneseToken,
	settings: FocusFadeSettings
): string | null {
	switch (token.pos) {
		case "conjunction":
			return settings.syntaxHighlightConjunctions ? "syntax-conjunction" : null;
		case "adverb":
			return settings.syntaxHighlightAdverbs ? "syntax-adverb" : null;
		case "adjective":
			return settings.syntaxHighlightAdjectives ? "syntax-adjective" : null;
		case "noun":
			return settings.syntaxHighlightNouns ? "syntax-noun" : null;
		case "verb":
			return settings.syntaxHighlightVerbs ? "syntax-verb" : null;
		case "weak-verb":
			return settings.syntaxHighlightWeakVerbs ? "syntax-weak-verb" : null;
		default:
			return null;
	}
}

function isFenceLine(text: string): boolean {
	return FENCE_LINE_REGEX.test(text);
}

function isLineInsideFence(doc: Text, lineNumber: number): boolean {
	let inFence = false;

	for (let number = 1; number < lineNumber; number += 1) {
		const line = doc.line(number);
		if (isFenceLine(line.text)) {
			inFence = !inFence;
		}
	}

	return inFence;
}
