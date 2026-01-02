// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/settings.ts
// Settings types and defaults for Focus Fade.
// It exists to keep configuration separate from UI and logic.
// Related files: src/main.ts, src/ui/settings-tab.ts, src/focus/extension.ts

export type FocusTarget = "sentence" | "paragraph" | "line";

export type SelectionBehavior = "pause" | "weaken" | "keep";

export interface FocusFadeSettings {
	enabled: boolean;
	target: FocusTarget;
	dimStrength: number;
	contextLines: number;
	markdownAware: boolean;
	selectionBehavior: SelectionBehavior;
	selectionDimStrength: number;
	applyToInactivePanes: boolean;
	transitionMs: number;
}

export const DEFAULT_SETTINGS: FocusFadeSettings = {
	enabled: false,
	target: "sentence",
	dimStrength: 60,
	contextLines: 0,
	markdownAware: true,
	selectionBehavior: "weaken",
	selectionDimStrength: 30,
	applyToInactivePanes: false,
	transitionMs: 120,
};
