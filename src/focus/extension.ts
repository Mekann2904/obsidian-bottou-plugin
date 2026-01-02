// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/focus/extension.ts
// CodeMirror extension that applies focus dimming decorations.
// It exists to keep editor behavior independent from Obsidian lifecycle code.
// Related files: src/focus/ranges.ts, src/settings.ts, src/utils/settings-bus.ts

import { RangeSetBuilder, type SelectionRange } from "@codemirror/state";
import {
	Decoration,
	DecorationSet,
	EditorView,
	ViewPlugin,
	type ViewUpdate,
} from "@codemirror/view";
import type { FocusFadeSettings } from "../settings";
import type { SettingsBus } from "../utils/settings-bus";
import {
	getActiveRanges,
	mergeRanges,
	expandRangesByLines,
} from "./ranges";
import type { FocusRange } from "./types";

export interface FocusFadeApi {
	getSettings(): FocusFadeSettings;
	settingsBus: SettingsBus;
}

export function createFocusFadeExtension(api: FocusFadeApi) {
	return ViewPlugin.fromClass(
		class FocusFadeViewPlugin {
			decorations: DecorationSet;
			private unsubscribe: () => void;
			private view: EditorView;
			private api: FocusFadeApi;

			constructor(view: EditorView) {
				this.view = view;
				this.api = api;
				this.decorations = buildDecorations(view, api.getSettings());

				this.unsubscribe = api.settingsBus.on(() => {
					this.decorations = buildDecorations(view, api.getSettings());
					this.view.dispatch({ userEvent: "focus-fade-settings" });
				});
			}

			update(update: ViewUpdate): void {
				if (
					update.docChanged ||
					update.selectionSet ||
					update.viewportChanged ||
					update.focusChanged
				) {
					this.decorations = buildDecorations(update.view, api.getSettings());
				}
			}

			destroy(): void {
				this.unsubscribe();
			}
		},
		{
			decorations: (plugin) => plugin.decorations,
		}
	);
}

function buildDecorations(
	view: EditorView,
	settings: FocusFadeSettings
): DecorationSet {
	if (!settings.enabled) {
		return Decoration.none;
	}

	if (!settings.applyToInactivePanes && !view.hasFocus) {
		return Decoration.none;
	}

	const selectionRanges = view.state.selection.ranges;
	const hasSelection = selectionRanges.some((range) => range.from !== range.to);

	if (hasSelection && settings.selectionBehavior === "pause") {
		return Decoration.none;
	}

	const activeRanges = resolveActiveRanges(
		view,
		settings,
		selectionRanges,
		hasSelection
	);

	if (activeRanges.length === 0) {
		return Decoration.none;
	}

	const dimClass =
		hasSelection && settings.selectionBehavior === "weaken"
			? "focus-fade-dim-line-weak"
			: "focus-fade-dim-line";

	const builder = new RangeSetBuilder<Decoration>();
	const decoratedLines = new Set<number>();

	// Apply dimming line-by-line so widgets (math/images) are affected too.
	for (const range of view.visibleRanges) {
		let line = view.state.doc.lineAt(range.from);

		while (true) {
			if (!decoratedLines.has(line.number)) {
				if (lineOverlapsActive(line.from, line.to, activeRanges)) {
					builder.add(
						line.from,
						line.from,
						Decoration.line({ class: "focus-fade-active-line" })
					);
				} else {
					builder.add(
						line.from,
						line.from,
						Decoration.line({ class: dimClass })
					);
				}
				decoratedLines.add(line.number);
			}

			if (line.to >= range.to || line.number >= view.state.doc.lines) {
				break;
			}

			line = view.state.doc.line(line.number + 1);
		}
	}

	return builder.finish();
}

function resolveActiveRanges(
	view: EditorView,
	settings: FocusFadeSettings,
	selectionRanges: readonly SelectionRange[],
	hasSelection: boolean
): FocusRange[] {
	const useSelectionAsActive =
		hasSelection && settings.selectionBehavior === "weaken";

	if (useSelectionAsActive) {
		const merged = mergeRanges(
			selectionRanges.map((range) => ({
				from: range.from,
				to: range.to,
			}))
		);

		const contextLines = Math.max(0, Math.floor(settings.contextLines));
		if (contextLines === 0) {
			return merged;
		}

		return expandRangesByLines(view.state.doc, merged, contextLines);
	}

	const cursors = selectionRanges.map((range) => range.head);
	return getActiveRanges(view.state, cursors, settings);
}

function lineOverlapsActive(
	lineFrom: number,
	lineTo: number,
	activeRanges: FocusRange[]
): boolean {
	for (const range of activeRanges) {
		if (range.to < lineFrom) {
			continue;
		}
		if (range.from > lineTo) {
			return false;
		}
		return true;
	}
	return false;
}
