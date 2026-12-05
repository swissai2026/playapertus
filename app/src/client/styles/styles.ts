import type { Transition } from "motion/react";

import { STYLE_IDS, type StyleId } from "../../shared/look";

export { STYLE_IDS, type StyleId };

/**
 * What a site style changes beyond CSS tokens: layout shell, motion
 * character, sound palette and small behavioural quirks.
 */
export interface StyleSpec {
	id: StyleId;
	/** Overall page structure. */
	shell: "scatter" | "grid" | "terminal" | "lodge" | "garland";
	/** Where the page navigation lives: in the header bar, or as a dock that sticks to the bottom of the screen. */
	nav: "inline" | "dock";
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
	sound: "toy" | "click" | "bleep" | "wood" | "bell";
	/** Avatar drawing, shared with the art kit so scenes and faces speak one language. */
	avatar: "doodle" | "geometric" | "pixel" | "cutout" | "bauble";
	/** Reveal text letter by letter, terminal style. */
	typewriter: boolean;
}

export const STYLES: Record<StyleId, StyleSpec> = {
	fete: {
		id: "fete",
		shell: "scatter",
		nav: "inline",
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
	retro: {
		id: "retro",
		shell: "terminal",
		nav: "inline",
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
	chalet: {
		id: "chalet",
		shell: "lodge",
		nav: "dock",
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
	advent: {
		id: "advent",
		shell: "garland",
		nav: "inline",
		motion: {
			enter: { type: "spring", stiffness: 110, damping: 20, mass: 1.2 },
			snap: { type: "spring", stiffness: 320, damping: 26 },
			distance: -18,
			tilt: 0,
		},
		sound: "bell",
		avatar: "bauble",
		typewriter: false,
	},
};

export function isStyleId(value: unknown): value is StyleId {
	return typeof value === "string" && (STYLE_IDS as readonly string[]).includes(value);
}
