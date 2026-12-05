import type { SVGProps } from "react";

/**
 * Line icons drawn in the current text colour, so they follow every style
 * and never depend on an emoji font.
 */
const PATHS = {
	back: "M15 5 8 12l7 7",
	settings: "M4 7h10M18 7h2M4 17h4M12 17h8 M16 4.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5 M10 14.5a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5",
	tv: "M3 6h18v11H3z M8 21h8 M12 17v4",
	skip: "M5 5l9 7-9 7z M18 5v14",
	pin: "M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z M12 7a2.5 2.5 0 1 1 0 5a2.5 2.5 0 1 1 0-5",
	sound: "M4 9v6h4l5 4V5L8 9z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12",
	mute: "M4 9v6h4l5 4V5L8 9z M17 9l5 6 M22 9l-5 6",
	system: "M3 5h18v11H3z M8 20h8 M12 16v4",
	light:
		"M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8 M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4",
	dark: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
	music: "M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
	check: "M5 12.5l4.5 4.5L19 7.5",
	close: "M6.5 6.5l11 11 M17.5 6.5l-11 11",
	key: "M14.5 4.5a5 5 0 1 1-4.6 7L4 17.4V20h3v-2h2v-2h2l1-1a5 5 0 0 1 2.5-10.5 M16 8.5h.01",
	download: "M12 4v11 M7 10.5l5 5 5-5 M5 20h14",
	copy: "M8 8h11v11H8z M5 16V5h11",
	bot: "M5 9h14v10H5z M12 5v4 M12 3.5a1.5 1.5 0 1 1 0 .01 M9 13.5h.01 M15 13.5h.01 M9.5 16.5h5",
	medal: "M8 3l4 6 4-6 M12 21a6 6 0 1 1 0-12a6 6 0 1 1 0 12 M12 13v4",
	laugh: "M12 21a9 9 0 1 1 0-18a9 9 0 1 1 0 18 M7.5 13.5h9a4.5 4.5 0 0 1-9 0z M8 9.5l2 1-2 1 M16 9.5l-2 1 2 1",
	wow: "M12 21a9 9 0 1 1 0-18a9 9 0 1 1 0 18 M9 9.5h.01 M15 9.5h.01 M12 17.5a2 2.5 0 1 1 0-5a2 2.5 0 1 1 0 5",
	heart: "M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20z",
	fire: "M12 21c-4 0-7-2.8-7-6.8 0-3.9 3.4-6 3.4-9.2C11 6.6 13 9 13 11c1-.6 1.6-1.8 1.6-3.2C17.4 9.6 19 12 19 14.2 19 18.2 16 21 12 21z",
	share: "M12 3v12 M7 8l5-5 5 5 M5 14v6h14v-6",
	trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13",
	plus: "M12 5v14 M5 12h14",
	minus: "M5 12h14",
	pen: "M4 20l4-1 11-11-3-3L5 16z M14 7l3 3",
	eye: "M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6",
	map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14",
	star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z",
	word: "M5 6h14 M5 12h9 M5 18h11",
	swap: "M4 8h13l-3-3 M20 16H7l3 3",
	flag: "M5 21V4 M5 4h13l-3 4.5 3 4.5H5",
	info: "M12 21a9 9 0 1 1 0-18a9 9 0 1 1 0 18 M12 11v6 M12 7.5h.01",
	up: "M12 19V6 M6 11.5 12 5.5l6 6",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5", ...rest }: { name: IconName } & SVGProps<SVGSVGElement>) {
	return (
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth={2.2}
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
			aria-hidden
			{...rest}
		>
			<path d={PATHS[name]} />
		</svg>
	);
}

/** The Apertus mark, a large Λ beside a smaller V, drawn in the current text color. */
export function ApertusMark({ className = "h-5", ...rest }: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="3159 663 294 154" fill="currentColor" stroke="currentColor" className={className} aria-hidden {...rest}>
			<path
				strokeWidth={13.82}
				d="m3295.23 768.4-49.2-85.5-49.42 85.5-5.02 8.74-17.07 29.52c-1.09 1.75-2.18 3.29-4.15 3.29a4.37 4.37 0 0 1-4.37-4.38c0-.87.22-1.53.65-2.19l75.66-131.41c.66-1.1 2.19-1.97 3.72-1.97s3.06.66 3.71 1.97l75.67 131.41c.43.66.65 1.32.65 2.19a4.37 4.37 0 0 1-4.37 4.38c-2.19 0-3.28-1.54-4.38-3.29l-17.05-29.52z"
			/>
			<path
				strokeWidth={9.21}
				d="m3333.69 724.84 42.55 73.95 42.75-73.95 4.35-7.57 14.76-25.54c.94-1.51 1.89-2.84 3.59-2.84a3.78 3.78 0 0 1 3.78 3.79c0 .75-.19 1.32-.56 1.89l-65.45 113.68c-.57.94-1.89 1.7-3.21 1.7s-2.65-.57-3.22-1.7l-65.44-113.68c-.38-.57-.57-1.14-.57-1.89a3.78 3.78 0 0 1 3.78-3.79c1.89 0 2.84 1.33 3.78 2.84l14.76 25.54z"
			/>
		</svg>
	);
}

/** The Swiss flag: a white cross on a red square. */
export function SwissFlag({ className = "size-4", ...rest }: SVGProps<SVGSVGElement>) {
	return (
		<svg viewBox="0 0 32 32" className={className} aria-hidden {...rest}>
			<rect width="32" height="32" fill="#da291c" />
			<path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff" />
		</svg>
	);
}
