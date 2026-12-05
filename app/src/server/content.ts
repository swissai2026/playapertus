import type { CantonCode } from "../shared/cantons";
import type { LocalizedText } from "../shared/locale";

export interface Situation {
	id: string;
	prompt: LocalizedText;
	topic: string;
}

export interface Expression {
	id: string;
	term: string;
	language: string;
	variety: string;
	cantons: CantonCode[];
	meaning: LocalizedText;
	example?: string;
	category: string;
	confidence: "high" | "medium";
}

export interface Cliche {
	id: string;
	canton: CantonCode | null;
	prompt: LocalizedText;
	topic: string;
}

export interface Proverb {
	id: string;
	language: string;
	text: string;
	meaning_en: string;
}

/** Seed content bundled at build time; a missing file yields an empty list. */
const files = import.meta.glob<unknown[]>("../../data/seed/*.json", { eager: true, import: "default" });

function seed<T>(name: string): T[] {
	return (files[`../../data/seed/${name}.json`] ?? []) as T[];
}

export const SITUATIONS = seed<Situation>("situations");
export const EXPRESSIONS = seed<Expression>("expressions");
export const CLICHES = seed<Cliche>("cliches");
export const PROVERBS = seed<Proverb>("proverbs");
