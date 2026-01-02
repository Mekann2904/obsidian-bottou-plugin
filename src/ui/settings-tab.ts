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

		containerEl.createEl("h2", { text: "Syntax Highlight" });

		new Setting(containerEl)
			.setName("Syntax Highlight を有効にする")
			.setDesc("英語と日本語を簡易判定で色分けします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightEnabled)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightEnabled = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("形容詞をハイライト")
			.setDesc("形容詞を色分けします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightAdjectives)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightAdjectives = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("副詞をハイライト")
			.setDesc("副詞を色分けします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightAdverbs)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightAdverbs = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("名詞をハイライト")
			.setDesc("名詞を色分けします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightNouns)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightNouns = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("動詞をハイライト")
			.setDesc("動詞を色分けします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightVerbs)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightVerbs = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("接続詞をハイライト")
			.setDesc("接続詞を色分けします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightConjunctions)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightConjunctions = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("弱い動詞をハイライト")
			.setDesc("be 動詞や have/do などを色分けします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightWeakVerbs)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightWeakVerbs = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("日本語を判定")
			.setDesc("日本語の簡易判定を有効にします。")
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.syntaxHighlightJapanese)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightJapanese = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName("日本語解析エンジン")
			.setDesc("PC のローカルエンジン連携に切り替えます。")
			.addDropdown((dropdown) =>
				dropdown
					.addOption("heuristic", "内蔵（簡易）")
					.addOption("mecab", "MeCab")
					.setValue(this.plugin.settings.syntaxHighlightJapaneseEngine)
					.onChange(async (value) => {
						this.plugin.settings.syntaxHighlightJapaneseEngine =
							value as typeof this.plugin.settings.syntaxHighlightJapaneseEngine;
						await this.plugin.saveSettings();
						this.display();
					})
			);

		const engine = this.plugin.settings.syntaxHighlightJapaneseEngine;

		if (engine === "mecab") {
			new Setting(containerEl)
				.setName("MeCab 実行パス")
				.setDesc("空なら mecab を使います。mecabu は非推奨です。")
				.addText((text) =>
					text
						.setPlaceholder("mecab")
						.setValue(this.plugin.settings.mecabPath)
						.onChange(async (value) => {
							this.plugin.settings.mecabPath = value;
							await this.plugin.saveSettings();
						})
				);

			new Setting(containerEl)
				.setName("MeCab 辞書パス")
				.setDesc("辞書フォルダのパスです。sys.dic でも可。")
				.addText((text) =>
					text
						.setPlaceholder("/path/to/dic")
						.setValue(this.plugin.settings.mecabDictionaryPath)
						.onChange(async (value) => {
							this.plugin.settings.mecabDictionaryPath = value;
							await this.plugin.saveSettings();
						})
				);
		}
	}
}
