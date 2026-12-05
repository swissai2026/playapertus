import type { Transition } from "motion/react";

export const STYLE_IDS = ["fete", "swiss", "neon", "retro", "alpine", "kiosk", "chalet", "rave", "post", "riso"] as const;
export type StyleId = (typeof STYLE_IDS)[number];

/**
 * What a site style changes beyond CSS tokens: layout shell, motion
 * character, sound palette and small behavioural quirks.
 */
export interface StyleSpec {
	id: StyleId;
	/** Overall page structure. */
	shell: "scatter" | "grid" | "cabinet" | "terminal" | "float" | "masthead" | "lodge" | "parade" | "board" | "zine";
	/**
	 * Where the page navigation lives: in the header bar, as a strip under it, as a dock that
	 * sticks to the bottom of the screen, or as a rail down the left edge on wide screens.
	 */
	nav: "inline" | "strip" | "dock" | "rail";
	/** A line above the header bar: a dated edition line, or a scrolling banner. */
	topline: "none" | "dateline" | "marquee";
	/** What the home page leads with: the product name, or its tagline set as a newspaper headline under a masthead that already carries the name. */
	headline: "name" | "tagline";
	/** How a score changes: digits roll to the new value, or flip like a departure board. */
	counter: "roll" | "flip";
	motion: {
		/** Entrances of cards and panels. */
		enter: Transition;
		/** Small UI feedback (taps, toggles). */
		snap: Transition;
		/** How far items travel when they appear. */
		distance: number;
		/** Random tilt in degrees for cards, 0 for none. */
		tilt: number;
	};
	sound: "toy" | "click" | "synth" | "bleep" | "bell" | "press" | "wood" | "rave" | "chime" | "zine";
	/** Avatar drawing, shared with the art kit so scenes and faces speak one language. */
	avatar: "doodle" | "geometric" | "outline" | "pixel" | "soft" | "halftone" | "cutout" | "smiley" | "pictogram" | "riso";
	/** Reveal text letter by letter, terminal style. */
	typewriter: boolean;
}

export const STYLES: Record<StyleId, StyleSpec> = {
	fete: {
		id: "fete",
		shell: "scatter",
		nav: "inline",
		topline: "none",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "spring", stiffness: 420, damping: 18, mass: 0.9 },
			snap: { type: "spring", stiffness: 700, damping: 20 },
			distance: 40,
			tilt: 2.5,
		},
		sound: "toy",
		avatar: "doodle",
		typewriter: false,
	},
	swiss: {
		id: "swiss",
		shell: "grid",
		nav: "inline",
		topline: "none",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "tween", ease: [0.2, 0, 0, 1], duration: 0.28 },
			snap: { type: "tween", ease: "easeOut", duration: 0.12 },
			distance: 16,
			tilt: 0,
		},
		sound: "click",
		avatar: "geometric",
		typewriter: false,
	},
	neon: {
		id: "neon",
		shell: "cabinet",
		nav: "inline",
		topline: "none",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "spring", stiffness: 500, damping: 30 },
			snap: { type: "spring", stiffness: 900, damping: 30 },
			distance: 24,
			tilt: 0,
		},
		sound: "synth",
		avatar: "outline",
		typewriter: false,
	},
	retro: {
		id: "retro",
		shell: "terminal",
		nav: "inline",
		topline: "none",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "tween", ease: "linear", duration: 0.12 },
			snap: { type: "tween", ease: "linear", duration: 0.05 },
			distance: 0,
			tilt: 0,
		},
		sound: "bleep",
		avatar: "pixel",
		typewriter: true,
	},
	alpine: {
		id: "alpine",
		shell: "float",
		nav: "inline",
		topline: "none",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "spring", stiffness: 160, damping: 22 },
			snap: { type: "spring", stiffness: 400, damping: 28 },
			distance: 28,
			tilt: 0,
		},
		sound: "bell",
		avatar: "soft",
		typewriter: false,
	},
	kiosk: {
		id: "kiosk",
		shell: "masthead",
		nav: "strip",
		topline: "dateline",
		counter: "roll",
		headline: "tagline",
		motion: {
			enter: { type: "tween", ease: [0.7, 0, 0.2, 1], duration: 0.22 },
			snap: { type: "tween", ease: "easeOut", duration: 0.09 },
			distance: 20,
			tilt: 0.8,
		},
		sound: "press",
		avatar: "halftone",
		typewriter: false,
	},
	chalet: {
		id: "chalet",
		shell: "lodge",
		nav: "dock",
		topline: "none",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "spring", stiffness: 90, damping: 11, mass: 1.1 },
			snap: { type: "spring", stiffness: 260, damping: 14 },
			distance: 36,
			tilt: 1.2,
		},
		sound: "wood",
		avatar: "cutout",
		typewriter: false,
	},
	rave: {
		id: "rave",
		shell: "parade",
		nav: "inline",
		topline: "marquee",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "spring", stiffness: 320, damping: 12, mass: 0.8 },
			snap: { type: "spring", stiffness: 800, damping: 12 },
			distance: 56,
			tilt: 3.5,
		},
		sound: "rave",
		avatar: "smiley",
		typewriter: false,
	},
	post: {
		id: "post",
		shell: "board",
		nav: "strip",
		topline: "none",
		counter: "flip",
		headline: "name",
		motion: {
			enter: { type: "tween", ease: [0.4, 0, 0.2, 1], duration: 0.24 },
			snap: { type: "tween", ease: [0.4, 0, 0.2, 1], duration: 0.14 },
			distance: 24,
			tilt: 0,
		},
		sound: "chime",
		avatar: "pictogram",
		typewriter: false,
	},
	riso: {
		id: "riso",
		shell: "zine",
		nav: "rail",
		topline: "none",
		counter: "roll",
		headline: "name",
		motion: {
			enter: { type: "spring", stiffness: 240, damping: 15, mass: 1 },
			snap: { type: "spring", stiffness: 520, damping: 17 },
			distance: 30,
			tilt: 2,
		},
		sound: "zine",
		avatar: "riso",
		typewriter: false,
	},
};

export function isStyleId(value: unknown): value is StyleId {
	return typeof value === "string" && (STYLE_IDS as readonly string[]).includes(value);
}
