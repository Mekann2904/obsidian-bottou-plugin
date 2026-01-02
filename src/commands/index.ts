// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/commands/index.ts
// Command registration for Focus Fade.
// It exists to keep command wiring out of the plugin lifecycle.
// Related files: src/main.ts, src/settings.ts, src/ui/settings-tab.ts

import type FocusFadePlugin from "../main";
import type { FocusTarget } from "../settings";

const TARGET_CYCLE: FocusTarget[] = ["sentence", "paragraph", "line"];

export function registerCommands(plugin: FocusFadePlugin): void {
	plugin.addCommand({
		id: "focus-fade-toggle",
		name: "Toggle focus fade",
		callback: async () => {
			plugin.settings.enabled = !plugin.settings.enabled;
			await plugin.saveSettings();
		},
	});

	plugin.addCommand({
		id: "focus-fade-cycle-target",
		name: "Cycle focus target",
		callback: async () => {
			const currentIndex = TARGET_CYCLE.indexOf(plugin.settings.target);
			const safeIndex = currentIndex >= 0 ? currentIndex : 0;
			const nextIndex = (safeIndex + 1) % TARGET_CYCLE.length;
			const nextTarget: FocusTarget =
				TARGET_CYCLE[nextIndex] ?? "sentence";
			plugin.settings.target = nextTarget;
			await plugin.saveSettings();
		},
	});
}
