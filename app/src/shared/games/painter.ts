import type { LocalizedText } from "../locale";

/** Data Museum: a painting rebuilt from its own pixels as a growing network. */
export type PainterAction = { type: "guess"; option: string };

/** Colour families a painting's pixels are counted in. */
export const HUES = ["black", "gray", "white", "brown", "red", "orange", "yellow", "olive", "green", "blue", "pink"] as const;
export type Hue = (typeof HUES)[number];

/** What is measured from a painting's pixels, and all that Apertus gets to see of it. */
export interface Measures {
	/** The largest colour families, as a share of the pixels in percent, largest first. */
	palette: [Hue, number][];
	/** Mean brightness, in percent. */
	brightness: number;
	/** Width divided by height. */
	ratio: number;
}

export interface PainterOption {
	key: string;
	title: LocalizedText;
	artist: string;
}

interface Painting {
	/** Public path of the painting. */
	image: string;
	options: PainterOption[];
}

export type PainterView = Painting &
	(
		| { phase: "guess"; done: string[]; mine: string | null }
		| { phase: "waiting" }
		| {
				phase: "reveal";
				answer: string;
				votes: Record<string, string>;
				points: Record<string, number>;
				year: string;
				museum: string;
				fact: LocalizedText;
				measures: Measures;
				/** Apertus's pick from the measures and why, null when it could not answer. */
				apertus: { key: string; why: string } | null;
				/** Where the reproduction comes from, for credit. */
				source: string;
		  }
	);
