// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/utils/settings-bus.ts
// Minimal event bus for settings updates.
// It exists to notify editor instances without heavy dependencies.
// Related files: src/main.ts, src/focus/extension.ts, src/ui/settings-tab.ts

type Listener = () => void;

export class SettingsBus {
	private listeners: Set<Listener> = new Set();

	on(listener: Listener): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	emit(): void {
		for (const listener of this.listeners) {
			listener();
		}
	}
}
