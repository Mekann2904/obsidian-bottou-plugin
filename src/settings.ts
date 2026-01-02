// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/settings.ts
// Settings types and defaults for Focus Fade.
// It exists to keep configuration separate from UI and logic.
// Related files: src/main.ts, src/ui/settings-tab.ts, src/focus/extension.ts

export type SelectionBehavior = "pause" | "weaken" | "keep";

export interface FocusFadeSettings {
	enabled: boolean;
	dimStrength: number;
	contextLines: number;
	selectionBehavior: SelectionBehavior;
	selectionDimStrength: number;
	applyToInactivePanes: boolean;
	transitionMs: number;
	syntaxHighlightEnabled: boolean;
	syntaxHighlightAdjectives: boolean;
	syntaxHighlightAdverbs: boolean;
	syntaxHighlightNouns: boolean;
	syntaxHighlightVerbs: boolean;
	syntaxHighlightConjunctions: boolean;
	syntaxHighlightWeakVerbs: boolean;
	syntaxHighlightJapanese: boolean;
	syntaxHighlightJapaneseEngine: "heuristic" | "mecab";
	mecabPath: string;
	mecabDictionaryPath: string;
}

export const DEFAULT_SETTINGS: FocusFadeSettings = {
	enabled: false,
	dimStrength: 60,
	contextLines: 0,
	selectionBehavior: "weaken",
	selectionDimStrength: 30,
	applyToInactivePanes: false,
	transitionMs: 120,
	syntaxHighlightEnabled: false,
	syntaxHighlightAdjectives: true,
	syntaxHighlightAdverbs: true,
	syntaxHighlightNouns: true,
	syntaxHighlightVerbs: true,
	syntaxHighlightConjunctions: true,
	syntaxHighlightWeakVerbs: true,
	syntaxHighlightJapanese: true,
	syntaxHighlightJapaneseEngine: "mecab",
	mecabPath: "",
	mecabDictionaryPath: "",
};
