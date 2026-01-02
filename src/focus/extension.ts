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
	getDimRangesForVisibleRange,
	mergeRanges,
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
			? "focus-fade-dim-weak"
			: "focus-fade-dim";

	const builder = new RangeSetBuilder<Decoration>();

	// Apply dimming only inside visible ranges to keep updates fast.
	for (const range of view.visibleRanges) {
		const dimRanges = getDimRangesForVisibleRange(
			range.from,
			range.to,
			activeRanges
		);

		for (const dimRange of dimRanges) {
			if (dimRange.from === dimRange.to) {
				continue;
			}
			builder.add(
				dimRange.from,
				dimRange.to,
				Decoration.mark({ class: dimClass })
			);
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
		return mergeRanges(
			selectionRanges.map((range) => ({
				from: range.from,
				to: range.to,
			}))
		);
	}

	const cursors = selectionRanges.map((range) => range.head);
	return getActiveRanges(view.state.doc, cursors, settings);
}
