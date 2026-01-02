// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/syntax/extension.ts
// CodeMirror extension that highlights parts of speech in plain text.
// It exists to provide an iA Writer style syntax highlight in Obsidian.
// Related files: src/syntax/japanese-engine.ts, src/settings.ts, styles.css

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

export interface SyntaxHighlightApi {
	getSettings(): FocusFadeSettings;
	settingsBus: SettingsBus;
}

type DecorationSpec = {
	from: number;
	to: number;
	className: string;
};

const INLINE_CODE_REGEX = /`+[^`]*`+/g;
const FENCE_LINE_REGEX = /^\s*([`~]{3,})(.*)$/;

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

			constructor(view: EditorView) {
				this.view = view;
				this.decorations = buildDecorations(view, api.getSettings());
				this.scheduleExternalAnalysis();

				this.unsubscribe = api.settingsBus.on(() => {
					this.decorations = buildDecorations(
						view,
						api.getSettings(),
						this.externalTokens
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
						this.externalTokens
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
							this.decorations = buildDecorations(
								this.view,
								settings,
								this.externalTokens
							);
							this.view.dispatch({ userEvent: "syntax-highlight-external" });
						})
						.catch((error) => {
							if (requestId !== this.requestId) {
								return;
							}
							this.externalTokens = [];
							this.decorations = buildDecorations(
								this.view,
								settings,
								this.externalTokens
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

				new Notice(`MeCab エラー: ${message}（日本語ハイライト停止）`);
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
	externalTokens: JapaneseToken[] = []
): DecorationSet {
	if (!settings.syntaxHighlightEnabled) {
		return Decoration.none;
	}

	const builder = new RangeSetBuilder<Decoration>();
	const useExternalJapanese = shouldUseExternalJapaneseEngine(settings);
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
				const lineSpecs: DecorationSpec[] = [];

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
