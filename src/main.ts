// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/main.ts
// Obsidian plugin entry point for Focus Fade.
// It exists to wire lifecycle, settings, commands, and editor extensions.
// Related files: src/settings.ts, src/focus/extension.ts, src/ui/settings-tab.ts

import { Plugin } from "obsidian";
import { registerCommands } from "./commands";
import { createFocusFadeExtension } from "./focus/extension";
import { DEFAULT_SETTINGS, type FocusFadeSettings } from "./settings";
import { createSyntaxHighlightExtension } from "./syntax/extension";
import { FocusFadeSettingTab } from "./ui/settings-tab";
import { SettingsBus } from "./utils/settings-bus";

export default class FocusFadePlugin extends Plugin {
	settings: FocusFadeSettings = { ...DEFAULT_SETTINGS };
	settingsBus = new SettingsBus();

	async onload(): Promise<void> {
		await this.loadSettings();
		this.applyCssVariables();

		this.registerEditorExtension(createFocusFadeExtension(this));
		this.registerEditorExtension(createSyntaxHighlightExtension(this));
		this.addSettingTab(new FocusFadeSettingTab(this));
		registerCommands(this);
	}

	getSettings(): FocusFadeSettings {
		return this.settings;
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
		this.applyCssVariables();
		this.settingsBus.emit();
	}

	private async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
		if (
			this.settings.syntaxHighlightJapaneseEngine !== "heuristic" &&
			this.settings.syntaxHighlightJapaneseEngine !== "mecab"
		) {
			this.settings.syntaxHighlightJapaneseEngine = "mecab";
		}
	}

	private applyCssVariables(): void {
		const root = document.body;
		if (!root) {
			return;
		}

		const dimStrength = clamp(this.settings.dimStrength, 0, 95);
		const weakStrength = clamp(this.settings.selectionDimStrength, 0, 95);
		const transitionMs = clamp(this.settings.transitionMs, 0, 1000);

		root.style.setProperty(
			"--focus-fade-dim-opacity",
			((100 - dimStrength) / 100).toFixed(2)
		);
		root.style.setProperty(
			"--focus-fade-dim-opacity-weak",
			((100 - weakStrength) / 100).toFixed(2)
		);
		root.style.setProperty(
			"--focus-fade-transition-ms",
			`${transitionMs}ms`
		);
	}
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}
