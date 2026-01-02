// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/focus/ranges.ts
// Focus range detection for sentence, paragraph, and line.
// It exists to keep text boundary logic isolated and testable.
// Related files: src/focus/extension.ts, src/focus/types.ts, src/settings.ts

import { Text } from "@codemirror/state";
import type { FocusFadeSettings } from "../settings";
import type { FocusRange } from "./types";

const SENTENCE_BOUNDARY = /[.!?。．？！]/;

export function getActiveRanges(
	doc: Text,
	cursorPositions: number[],
	settings: FocusFadeSettings
): FocusRange[] {
	const ranges: FocusRange[] = [];

	for (const pos of cursorPositions) {
		switch (settings.target) {
			case "line": {
				ranges.push(getLineRange(doc, pos));
				break;
			}
			case "paragraph": {
				ranges.push(getParagraphRange(doc, pos));
				break;
			}
			case "sentence":
			default: {
				ranges.push(getSentenceRange(doc, pos));
				break;
			}
		}
	}

	return mergeRanges(ranges);
}

export function mergeRanges(ranges: FocusRange[]): FocusRange[] {
	if (ranges.length === 0) {
		return [];
	}

const sorted = [...ranges].sort((a, b) => a.from - b.from);
const first = sorted[0];
if (!first) {
	return [];
}
const merged: FocusRange[] = [first];

	for (let index = 1; index < sorted.length; index += 1) {
	const current = sorted[index];
	const last = merged[merged.length - 1];

	if (!current || !last) {
		continue;
	}

		if (current.from <= last.to) {
			last.to = Math.max(last.to, current.to);
			continue;
		}

		merged.push({ from: current.from, to: current.to });
	}

	return merged;
}

export function getLineRange(doc: Text, pos: number): FocusRange {
	const line = doc.lineAt(pos);
	return { from: line.from, to: line.to };
}

export function getParagraphRange(doc: Text, pos: number): FocusRange {
	let line = doc.lineAt(pos);
	let startLine = line;
	let endLine = line;

	while (startLine.number > 1) {
		const previous = doc.line(startLine.number - 1);
		if (previous.text.trim().length === 0) {
			break;
		}
		startLine = previous;
	}

	while (endLine.number < doc.lines) {
		const next = doc.line(endLine.number + 1);
		if (next.text.trim().length === 0) {
			break;
		}
		endLine = next;
	}

	return { from: startLine.from, to: endLine.to };
}

export function getSentenceRange(doc: Text, pos: number): FocusRange {
	const line = doc.lineAt(pos);
	const offset = Math.max(0, Math.min(pos - line.from, line.text.length));
	const text = line.text;

	let startIndex = 0;
	for (let index = offset - 1; index >= 0; index -= 1) {
		const char = text.charAt(index);
		if (SENTENCE_BOUNDARY.test(char)) {
			startIndex = index + 1;
			break;
		}
	}

	let endIndex = text.length;
	for (let index = offset; index < text.length; index += 1) {
		const char = text.charAt(index);
		if (SENTENCE_BOUNDARY.test(char)) {
			endIndex = index + 1;
			break;
		}
	}

	return {
		from: line.from + startIndex,
		to: line.from + endIndex,
	};
}

export function getDimRangesForVisibleRange(
	visibleFrom: number,
	visibleTo: number,
	activeRanges: FocusRange[]
): FocusRange[] {
	const dimRanges: FocusRange[] = [];
	let cursor = visibleFrom;

	for (const range of activeRanges) {
		if (range.to <= visibleFrom) {
			continue;
		}
		if (range.from >= visibleTo) {
			break;
		}

		const start = Math.max(range.from, visibleFrom);
		const end = Math.min(range.to, visibleTo);

		if (cursor < start) {
			dimRanges.push({ from: cursor, to: start });
		}

		cursor = Math.max(cursor, end);
	}

	if (cursor < visibleTo) {
		dimRanges.push({ from: cursor, to: visibleTo });
	}

	return dimRanges;
}
