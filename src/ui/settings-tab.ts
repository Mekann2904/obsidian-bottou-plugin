// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/ui/settings-tab.ts
// Settings UI for Focus Fade.
// It exists to expose configuration with minimal friction.
// Related files: src/main.ts, src/settings.ts, src/commands/index.ts

import { PluginSettingTab, Setting } from "obsidian";
import type FocusFadePlugin from "../main";

export class FocusFadeSettingTab extends PluginSettingTab {
	private plugin: FocusFadePlugin;

	constructor(plugin: FocusFadePlugin) {
		super(plugin.app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		containerEl.createEl("h2", { text: "Focus Fade" });

		new Setting(containerEl)
			.setName("Enable focus fade")
			.setDesc("Dim non-active text while writing.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enabled)
					.onChange(async (value) => {
						this.plugin.settings.enabled = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Focus target")
			.setDesc("Choose the unit to keep fully visible.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("sentence", "Sentence")
					.addOption("paragraph", "Paragraph")
					.addOption("line", "Line")
					.setValue(this.plugin.settings.target)
					.onChange(async (value) => {
						this.plugin.settings.target = value as typeof this.plugin.settings.target;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Dim strength")
			.setDesc("How much to fade non-active text.")
			.addSlider((slider) =>
				slider
					.setLimits(0, 95, 5)
					.setValue(this.plugin.settings.dimStrength)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.dimStrength = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Selection behavior")
			.setDesc("How focus behaves while selecting text.")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("pause", "Pause dimming")
					.addOption("weaken", "Weaken dimming")
					.addOption("keep", "Keep dimming")
					.setValue(this.plugin.settings.selectionBehavior)
					.onChange(async (value) => {
						this.plugin.settings.selectionBehavior =
							value as typeof this.plugin.settings.selectionBehavior;
						await this.plugin.saveSettings();
						this.display();
					})
			);

		new Setting(containerEl)
			.setName("Weakened dim strength")
			.setDesc("Used when selection behavior is set to weaken.")
			.addSlider((slider) =>
				slider
					.setLimits(0, 95, 5)
					.setValue(this.plugin.settings.selectionDimStrength)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.selectionDimStrength = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Apply to inactive panes")
			.setDesc("Keep dimming even when the editor is not focused.")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.applyToInactivePanes)
					.onChange(async (value) => {
						this.plugin.settings.applyToInactivePanes = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("Fade transition")
			.setDesc("Fade duration in milliseconds.")
			.addSlider((slider) =>
				slider
					.setLimits(0, 300, 10)
					.setValue(this.plugin.settings.transitionMs)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.transitionMs = value;
						await this.plugin.saveSettings();
					})
			);
	}
}
