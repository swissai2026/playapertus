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
	music: "M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0 M20 16a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
	check: "M5 12.5l4.5 4.5L19 7.5",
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
