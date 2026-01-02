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
			.setName("フォーカスフェードを有効にする")
			.setDesc("非アクティブなテキストを減光します。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enabled)
					.onChange(async (value) => {
						this.plugin.settings.enabled = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("フォーカス対象")
			.setDesc("強調する単位を選びます。")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("sentence", "文")
					.addOption("paragraph", "段落")
					.addOption("line", "行")
					.setValue(this.plugin.settings.target)
					.onChange(async (value) => {
						this.plugin.settings.target = value as typeof this.plugin.settings.target;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("減光の強さ")
			.setDesc("非アクティブ部分の暗さです。")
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
			.setName("前後の行数")
			.setDesc("フォーカスの前後で維持する行数です（0=なし）。")
			.addSlider((slider) =>
				slider
					.setLimits(0, 6, 1)
					.setValue(this.plugin.settings.contextLines)
					.setDynamicTooltip()
					.onChange(async (value) => {
						this.plugin.settings.contextLines = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("選択中の挙動")
			.setDesc("範囲選択中の減光の動作です。")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("pause", "減光を停止")
					.addOption("weaken", "減光を弱める")
					.addOption("keep", "減光を維持")
					.setValue(this.plugin.settings.selectionBehavior)
					.onChange(async (value) => {
						this.plugin.settings.selectionBehavior =
							value as typeof this.plugin.settings.selectionBehavior;
						await this.plugin.saveSettings();
						this.display();
					})
			);

		new Setting(containerEl)
			.setName("弱減光の強さ")
			.setDesc("選択中に弱める設定のときに使います。")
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
			.setName("非アクティブペインにも適用")
			.setDesc("フォーカスが外れていても減光します。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.applyToInactivePanes)
					.onChange(async (value) => {
						this.plugin.settings.applyToInactivePanes = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("フェード時間")
			.setDesc("フェードの長さ（ms）です。")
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

		new Setting(containerEl)
			.setName("Markdown 準拠のフォーカス")
			.setDesc("構文ブロック単位でフォーカス範囲を決めます。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.markdownAware)
					.onChange(async (value) => {
						this.plugin.settings.markdownAware = value;
						await this.plugin.saveSettings();
					})
			);
	}
}
