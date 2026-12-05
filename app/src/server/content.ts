import cliches from "../../data/seed/cliches.json";
import expressions from "../../data/seed/expressions.json";
import proverbs from "../../data/seed/proverbs.json";
import situations from "../../data/seed/situations.json";
import traps from "../../data/seed/traps.json";
import type { CantonCode } from "../shared/cantons";
import type { CardKind } from "../shared/games/tour";
import type { LocalizedText } from "../shared/locale";

/** Where a seed entry comes from: a URL or "original", its licence, and whether a person has checked it. */
export interface Sourced {
	source: string;
	licence: string;
	reviewed: boolean;
}

export interface Situation extends Sourced {
	id: string;
	prompt: LocalizedText;
	topic: string;
}

/** How widely an expression is known where it is used: 0 anyone can guess it, 1 most locals know it, 2 some do, 3 few do. */
export type Tier = 0 | 1 | 2 | 3;

export interface Expression extends Sourced {
	id: string;
	term: string;
	language: string;
	variety: string;
	cantons: CantonCode[];
	meaning: LocalizedText;
	example?: string;
	category: string;
	confidence: "high" | "medium";
	tier: Tier;
}

export interface Cliche extends Sourced {
	id: string;
	canton: CantonCode | null;
	prompt: LocalizedText;
	topic: string;
	/** Anyone can answer it, without knowing the canton. */
	outsider: boolean;
}

export interface Proverb extends Sourced {
	id: string;
	language: string;
	text: string;
	meaning_en: string;
}

/**
 * A claim about something Swiss that is false on purpose and harmless. Sounds Right? mixes these in
 * among Apertus's explanations. The tier says who can tell: 0 anyone, 1 anyone who knows Switzerland
 * (or speaks the language, if there is one), 2 someone who lives here.
 */
export interface Trap extends Sourced {
	id: string;
	kind: CardKind;
	language: string | null;
	cantons: CantonCode[];
	tier: 0 | 1 | 2;
	title: LocalizedText;
	claim: LocalizedText;
	/** What is true instead, shown at the reveal. */
	truth: LocalizedText;
}

export const SITUATIONS = situations as Situation[];
export const EXPRESSIONS = expressions as Expression[];
export const CLICHES = cliches as Cliche[];
export const PROVERBS = proverbs as Proverb[];
export const TRAPS = traps as Trap[];

/** Sources of the seed content, for attribution in the dataset; data/DATASETS.md has the full catalogue. */
export const SEED_SOURCES = [
	{
		name: "Wiktionary (French, English and German editions)",
		url: "https://www.wiktionary.org",
		licence: "CC BY-SA 4.0",
		use: "Bluff words and meanings; Lost in Translation sayings",
	},
	{
		name: "Wikipedia (it), Lingua italiana in Svizzera",
		url: "https://it.wikipedia.org/wiki/Lingua_italiana_in_Svizzera",
		licence: "CC BY-SA 4.0",
		use: "Swiss Italian words for Bluff",
	},
	{
		name: "Wikiquote (English), Romansh proverbs",
		url: "https://en.wikiquote.org/wiki/Romansh_proverbs",
		licence: "CC BY-SA 4.0",
		use: "Romansh sayings for Lost in Translation",
	},
	{
		name: "Wikipedia (it), Boccalino and Zincarlin",
		url: "https://it.wikipedia.org/wiki/Boccalino",
		licence: "CC BY-SA 4.0",
		use: "Ticino words for Bluff",
	},
	{
		name: "Apertus Party",
		url: null,
		licence: "CC BY-SA 4.0",
		use: "Situations, Cliché sentences and Sounds Right? trap claims written for the games",
	},
];
