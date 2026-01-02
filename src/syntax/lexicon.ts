// /Users/mekann/obsidian/.obsidian/plugins/obsidian-bottou-plugin/src/syntax/lexicon.ts
// Minimal word lists and heuristics for syntax highlight.
// It exists to keep detection rules in one small module.
// Related files: src/syntax/extension.ts, src/settings.ts, styles.css

const COORDINATING_CONJUNCTIONS = new Set([
	"for",
	"and",
	"nor",
	"but",
	"or",
	"yet",
	"so",
]);

const SUBORDINATING_CONJUNCTIONS = new Set([
	"after",
	"although",
	"as",
	"because",
	"before",
	"if",
	"lest",
	"once",
	"since",
	"than",
	"that",
	"though",
	"till",
	"unless",
	"until",
	"when",
	"whenever",
	"where",
	"wherever",
	"while",
]);

const CORRELATIVE_CONJUNCTIONS = new Set([
	"both",
	"either",
	"neither",
	"not",
	"only",
	"but",
	"also",
	"whether",
	"or",
	"and",
	"nor",
]);

const CONJUNCTION_PHRASES: string[][] = [
	["as", "if"],
	["as", "long", "as"],
	["as", "much", "as"],
	["as", "soon", "as"],
	["as", "though"],
	["by", "the", "time"],
	["even", "if"],
	["even", "though"],
	["in", "case"],
	["in", "order", "that"],
	["only", "if"],
	["provided", "that"],
	["so", "that"],
	["both", "and"],
	["either", "or"],
	["neither", "nor"],
	["not", "only", "but", "also"],
	["whether", "or"],
];

const WEAK_VERBS = new Set([
	"am",
	"is",
	"are",
	"was",
	"were",
	"be",
	"been",
	"being",
	"have",
	"has",
	"had",
	"do",
	"does",
	"did",
]);

const DETERMINERS = new Set([
	"a",
	"an",
	"the",
	"this",
	"that",
	"these",
	"those",
	"my",
	"your",
	"his",
	"her",
	"its",
	"our",
	"their",
]);

const COMMON_VERBS = new Set([
	"say",
	"make",
	"go",
	"take",
	"come",
	"see",
	"know",
	"get",
	"give",
	"think",
	"write",
	"read",
	"tell",
	"ask",
	"call",
	"feel",
	"look",
	"seem",
	"try",
	"leave",
	"work",
	"need",
	"start",
	"move",
	"live",
	"believe",
]);

const ADJECTIVE_SUFFIXES = [
	"able",
	"ible",
	"al",
	"ary",
	"ful",
	"ic",
	"ical",
	"ish",
	"ive",
	"less",
	"ous",
	"y",
	"ent",
	"ant",
];

const ADVERB_EXCEPTIONS = new Set([
	"family",
	"reply",
	"rely",
	"only",
	"apply",
	"supply",
	"ugly",
]);

const ADJECTIVE_EXCEPTIONS = new Set([
	"family",
	"friendly",
	"likely",
	"only",
	"reply",
	"apply",
	"supply",
]);

const JP_CONJUNCTIONS = new Set([
	"しかし",
	"けれど",
	"けれども",
	"だが",
	"ただ",
	"そして",
	"それで",
	"だから",
	"なので",
	"また",
	"さらに",
	"つまり",
	"一方",
	"ところが",
	"ちなみに",
	"なお",
]);

const JP_ADVERBS = new Set([
	"とても",
	"かなり",
	"すごく",
	"だいぶ",
	"すぐに",
	"すでに",
	"やはり",
	"やっぱり",
	"ほとんど",
	"まったく",
	"すこし",
	"少し",
	"たいてい",
	"たぶん",
	"おそらく",
	"きっと",
	"ぜひ",
]);

const JP_WEAK_VERBS = new Set([
	"する",
	"した",
	"して",
	"している",
	"してる",
	"なる",
	"なった",
	"なって",
	"ある",
	"あった",
	"いて",
	"いる",
	"いた",
	"です",
	"でした",
	"だ",
	"だった",
	"である",
	"できます",
	"できる",
	"できた",
	"できて",
	"ます",
	"ました",
]);

export function isConjunctionWord(word: string): boolean {
	return (
		COORDINATING_CONJUNCTIONS.has(word) ||
		SUBORDINATING_CONJUNCTIONS.has(word) ||
		CORRELATIVE_CONJUNCTIONS.has(word)
	);
}

export function getConjunctionPhrases(): string[][] {
	return CONJUNCTION_PHRASES;
}

export function isWeakVerb(word: string): boolean {
	return WEAK_VERBS.has(word);
}

export function isAdverb(word: string): boolean {
	if (word.length < 4) {
		return false;
	}

	if (ADVERB_EXCEPTIONS.has(word)) {
		return false;
	}

	return word.endsWith("ly");
}

export function isAdjective(word: string): boolean {
	if (ADJECTIVE_EXCEPTIONS.has(word)) {
		return false;
	}

	return ADJECTIVE_SUFFIXES.some((suffix) => word.endsWith(suffix));
}

export function isVerb(word: string): boolean {
	if (COMMON_VERBS.has(word)) {
		return true;
	}

	return word.endsWith("ed") || word.endsWith("ing");
}

export function isNoun(word: string, previousWord: string | null): boolean {
	if (previousWord && DETERMINERS.has(previousWord)) {
		return true;
	}

	return false;
}

export function isJapaneseConjunction(word: string): boolean {
	return JP_CONJUNCTIONS.has(word);
}

export function isJapaneseAdverb(word: string): boolean {
	return JP_ADVERBS.has(word) || word.endsWith("的に");
}

export function isJapaneseWeakVerb(word: string): boolean {
	if (JP_WEAK_VERBS.has(word)) {
		return true;
	}

	return word.endsWith("です") || word.endsWith("でした");
}

export function isJapaneseAdjective(word: string): boolean {
	if (word.endsWith("的") || word.endsWith("的な")) {
		return true;
	}

	return word.length > 1 && word.endsWith("い");
}

export function isJapaneseVerb(word: string): boolean {
	if (word.endsWith("する") || word.endsWith("した") || word.endsWith("して")) {
		return true;
	}

	return /[うくすつむぶぬぐる]$/.test(word);
}

export function isJapaneseNoun(word: string): boolean {
	return /[\u4e00-\u9fff\u30a0-\u30ff]/.test(word);
}
