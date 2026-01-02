// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/commands/index.ts
// Command registration for Focus Fade.
// It exists to keep command wiring out of the plugin lifecycle.
// Related files: src/main.ts, src/settings.ts, src/ui/settings-tab.ts

import type FocusFadePlugin from "../main";

export function registerCommands(plugin: FocusFadePlugin): void {
	plugin.addCommand({
		id: "focus-fade-toggle",
		name: "Toggle focus fade",
		callback: async () => {
			plugin.settings.enabled = !plugin.settings.enabled;
			await plugin.saveSettings();
		},
	});
}
