// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/focus/ranges.ts
// Focus range detection for sentence, paragraph, and line.
// It exists to keep text boundary logic isolated and testable.
// Related files: src/focus/extension.ts, src/focus/types.ts, src/settings.ts

import { EditorState, Text } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import type { SyntaxNode } from "@lezer/common";
import type { FocusFadeSettings } from "../settings";
import type { FocusRange } from "./types";

const SENTENCE_BOUNDARY = /[.!?。．？！]/;
const URL_REGEX = /\bhttps?:\/\/[^\s)>"']+/g;
const LIST_ITEM_REGEX = /^(\s*)(?:[-+*]|\d+[.)])\s+/;
const PARAGRAPH_NODES = new Set(["Paragraph"]);
const LIST_CONTAINER_NODES = new Set([
	"OrderedList",
	"BulletList",
	"List",
	"TaskList",
]);
const BLOCK_NODES = new Set([
	"ATXHeading",
	"SetextHeading",
	"Heading",
	"Blockquote",
	"ListItem",
	"OrderedList",
	"BulletList",
	"TaskListItem",
	"FencedCode",
	"CodeBlock",
	"HorizontalRule",
	"Table",
	"TableRow",
	"TableCell",
	"HTMLBlock",
	"YAMLFrontmatter",
	"Frontmatter",
	"Callout",
]);

export function getActiveRanges(
	state: EditorState,
	cursorPositions: number[],
	settings: FocusFadeSettings
): FocusRange[] {
	const ranges: FocusRange[] = [];
	const contextLines = Math.max(0, Math.floor(settings.contextLines));
	const doc = state.doc;

	for (const pos of cursorPositions) {
		let range: FocusRange;
		switch (settings.target) {
			case "line": {
				range = getLineRange(doc, pos);
				break;
			}
			case "paragraph": {
				range = settings.markdownAware
					? getMarkdownParagraphRange(state, pos) ?? getParagraphRange(doc, pos)
					: getParagraphRange(doc, pos);
				break;
			}
			case "sentence":
			default: {
				range = settings.markdownAware
					? getMarkdownSentenceRange(state, pos) ?? getSentenceRange(doc, pos)
					: getSentenceRange(doc, pos);
				break;
			}
		}

		const expanded =
			contextLines > 0 ? expandRangeByLines(doc, range, contextLines) : range;

		ranges.push(expanded);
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
	const protectedRanges = getProtectedRanges(text);

	let startIndex = 0;
	for (let index = offset - 1; index >= 0; index -= 1) {
		const char = text.charAt(index);
		if (SENTENCE_BOUNDARY.test(char) && !isProtectedIndex(index, protectedRanges)) {
			startIndex = index + 1;
			break;
		}
	}

	let endIndex = text.length;
	for (let index = offset; index < text.length; index += 1) {
		const char = text.charAt(index);
		if (SENTENCE_BOUNDARY.test(char) && !isProtectedIndex(index, protectedRanges)) {
			endIndex = index + 1;
			break;
		}
	}

	return {
		from: line.from + startIndex,
		to: line.from + endIndex,
	};
}

function getMarkdownSentenceRange(
	state: EditorState,
	pos: number
): FocusRange | null {
	const textList = getListBlockRangeFromText(state.doc, pos);
	if (textList) {
		return textList;
	}

	const listContainer = findNearestNodeRange(
		state,
		pos,
		LIST_CONTAINER_NODES
	);
	if (listContainer) {
		return listContainer;
	}

	const paragraph = findNearestNodeRange(state, pos, PARAGRAPH_NODES);
	if (!paragraph) {
		const block = findNearestNodeRange(state, pos, BLOCK_NODES);
		return block ?? null;
	}

	return getSentenceRangeInSlice(state.doc, paragraph, pos);
}

function getMarkdownParagraphRange(
	state: EditorState,
	pos: number
): FocusRange | null {
	const textList = getListBlockRangeFromText(state.doc, pos);
	if (textList) {
		return textList;
	}

	const listContainer = findNearestNodeRange(
		state,
		pos,
		LIST_CONTAINER_NODES
	);
	if (listContainer) {
		return listContainer;
	}

	const paragraph = findNearestNodeRange(state, pos, PARAGRAPH_NODES);
	if (paragraph) {
		return paragraph;
	}

	const block = findNearestNodeRange(state, pos, BLOCK_NODES);
	return block ?? null;
}

function findNearestNodeRange(
	state: EditorState,
	pos: number,
	nodeNames: Set<string>
): FocusRange | null {
	const tree = syntaxTree(state);
	let node: SyntaxNode | null = tree.resolveInner(pos, -1);

	while (node) {
		if (nodeNames.has(node.name)) {
			return { from: node.from, to: node.to };
		}
		node = node.parent;
	}

	return null;
}

function getListBlockRangeFromText(doc: Text, pos: number): FocusRange | null {
	const currentLine = doc.lineAt(pos);
	if (isBlank(currentLine.text)) {
		return null;
	}

	const currentMatch = parseListItem(currentLine.text);
	let anchor: { number: number; indent: number } | null = null;

	if (currentMatch) {
		anchor = { number: currentLine.number, indent: currentMatch.indent };
	} else {
		anchor = findListAnchorLine(doc, currentLine.number);
		if (!anchor) {
			return null;
		}

		const currentIndent = getIndentWidth(currentLine.text);
		if (currentIndent <= anchor.indent) {
			return null;
		}
	}

	const baseIndent = anchor.indent;
	let startLineNumber = anchor.number;
	let endLineNumber = anchor.number;

	while (startLineNumber > 1) {
		const previous = doc.line(startLineNumber - 1);
		if (isBlank(previous.text)) {
			const next = doc.line(startLineNumber);
			if (isListBlockLine(next.text, baseIndent)) {
				startLineNumber -= 1;
				continue;
			}
			break;
		}

		if (!isListBlockLine(previous.text, baseIndent)) {
			break;
		}

		startLineNumber -= 1;
	}

	while (endLineNumber < doc.lines) {
		const next = doc.line(endLineNumber + 1);
		if (isBlank(next.text)) {
			const prev = doc.line(endLineNumber);
			const following =
				endLineNumber + 2 <= doc.lines ? doc.line(endLineNumber + 2) : null;

			if (
				following &&
				isListBlockLine(prev.text, baseIndent) &&
				isListBlockLine(following.text, baseIndent)
			) {
				endLineNumber += 1;
				continue;
			}
			break;
		}

		if (!isListBlockLine(next.text, baseIndent)) {
			break;
		}

		endLineNumber += 1;
	}

	const start = doc.line(startLineNumber);
	const end = doc.line(endLineNumber);

	return { from: start.from, to: end.to };
}

function findListAnchorLine(
	doc: Text,
	lineNumber: number
): { number: number; indent: number } | null {
	const current = doc.line(lineNumber);
	const currentIndent = getIndentWidth(current.text);

	const currentMatch = parseListItem(current.text);
	if (currentMatch) {
		return { number: lineNumber, indent: currentMatch.indent };
	}

	for (let number = lineNumber - 1; number >= 1; number -= 1) {
		const line = doc.line(number);
		if (isBlank(line.text)) {
			continue;
		}

		const match = parseListItem(line.text);
		if (match) {
			if (match.indent <= currentIndent) {
				return { number, indent: match.indent };
			}
			continue;
		}

		if (getIndentWidth(line.text) <= currentIndent) {
			break;
		}
	}

	return null;
}

function isListBlockLine(text: string, baseIndent: number): boolean {
	if (isBlank(text)) {
		return false;
	}

	const match = parseListItem(text);
	if (match) {
		return match.indent >= baseIndent;
	}

	return getIndentWidth(text) > baseIndent;
}

function parseListItem(
	text: string
): { indent: number } | null {
	const match = text.match(LIST_ITEM_REGEX);
	if (!match) {
		return null;
	}

	const indent = match[1]?.length ?? 0;
	return { indent };
}

function isBlank(text: string): boolean {
	return text.trim().length === 0;
}

function getIndentWidth(text: string): number {
	let count = 0;
	for (const char of text) {
		if (char === " ") {
			count += 1;
			continue;
		}
		if (char === "\t") {
			count += 4;
			continue;
		}
		break;
	}
	return count;
}

function getSentenceRangeInSlice(
	doc: Text,
	paragraph: FocusRange,
	pos: number
): FocusRange {
	const safePos = Math.max(paragraph.from, Math.min(pos, paragraph.to));
	const offset = safePos - paragraph.from;
	const text = doc.sliceString(paragraph.from, paragraph.to);
	const protectedRanges = getProtectedRanges(text);

	let startIndex = 0;
	for (let index = offset - 1; index >= 0; index -= 1) {
		const char = text.charAt(index);
		if (SENTENCE_BOUNDARY.test(char) && !isProtectedIndex(index, protectedRanges)) {
			startIndex = index + 1;
			break;
		}
	}

	let endIndex = text.length;
	for (let index = offset; index < text.length; index += 1) {
		const char = text.charAt(index);
		if (SENTENCE_BOUNDARY.test(char) && !isProtectedIndex(index, protectedRanges)) {
			endIndex = index + 1;
			break;
		}
	}

	return {
		from: paragraph.from + startIndex,
		to: paragraph.from + endIndex,
	};
}

function getProtectedRanges(text: string): FocusRange[] {
	const ranges: FocusRange[] = [];

	for (const match of text.matchAll(URL_REGEX)) {
		const start = match.index ?? 0;
		const value = match[0] ?? "";
		if (!value) {
			continue;
		}
		ranges.push({ from: start, to: start + value.length });
	}

	return ranges;
}

function isProtectedIndex(index: number, ranges: FocusRange[]): boolean {
	for (const range of ranges) {
		if (index >= range.from && index < range.to) {
			return true;
		}
	}
	return false;
}

function expandRangeByLines(
	doc: Text,
	range: FocusRange,
	contextLines: number
): FocusRange {
	const startLine = doc.lineAt(range.from);
	const safeEnd = range.to > range.from ? range.to - 1 : range.to;
	const clampedEnd = Math.max(0, Math.min(safeEnd, doc.length));
	const endLine = doc.lineAt(clampedEnd);

	const startNumber = Math.max(1, startLine.number - contextLines);
	const endNumber = Math.min(doc.lines, endLine.number + contextLines);

	const expandedStart = doc.line(startNumber);
	const expandedEnd = doc.line(endNumber);

	return { from: expandedStart.from, to: expandedEnd.to };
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
