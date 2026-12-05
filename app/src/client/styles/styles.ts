import type { Transition } from "motion/react";

export const STYLE_IDS = ["fete", "swiss", "neon", "retro", "alpine"] as const;
export type StyleId = (typeof STYLE_IDS)[number];

/**
 * What a site style changes beyond CSS tokens: layout shell, motion
 * character, sound palette and small behavioural quirks.
 */
export interface StyleSpec {
	id: StyleId;
	name: string;
	/** Browser chrome color. */
	themeColor: string;
	/** Overall page structure. */
	shell: "scatter" | "grid" | "cabinet" | "terminal" | "float";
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
	sound: "toy" | "click" | "synth" | "bleep" | "bell";
	/** Avatar drawing. */
	avatar: "doodle" | "geometric" | "outline" | "pixel" | "soft";
	/** Reveal text letter by letter, terminal style. */
	typewriter: boolean;
}

export const STYLES: Record<StyleId, StyleSpec> = {
	fete: {
		id: "fete",
		name: "Fête",
		themeColor: "#fbf3e4",
		shell: "scatter",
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
		name: "Helvetica",
		themeColor: "#f2f1ec",
		shell: "grid",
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
		name: "Neon",
		themeColor: "#07040f",
		shell: "cabinet",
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
		name: "Terminal 79",
		themeColor: "#120d05",
		shell: "terminal",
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
		name: "Alpine",
		themeColor: "#e9f1f5",
		shell: "float",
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
};

export function isStyleId(value: unknown): value is StyleId {
	return typeof value === "string" && (STYLE_IDS as readonly string[]).includes(value);
}
