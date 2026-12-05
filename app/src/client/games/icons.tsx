import type { GameId } from "../../shared/games";

/** One small pictogram per game, drawn with style colours. */
export function GameIcon({ game, className }: { game: GameId; className?: string }) {
	const common = {
		fill: "none",
		stroke: "var(--s-ink)",
		strokeWidth: 3,
		strokeLinecap: "round" as const,
		strokeLinejoin: "round" as const,
	};
	return (
		<svg viewBox="0 0 64 64" className={className} aria-hidden>
			<rect x="2" y="2" width="60" height="60" rx="16" fill={BG[game]} opacity="0.9" />
			{game === "impostor" && (
				<g {...common}>
					<circle cx="22" cy="30" r="8" fill="var(--s-raised)" />
					<circle cx="42" cy="30" r="8" fill="var(--s-bot)" />
					<path d="M38 29 h8 M14 46 q8 -6 16 0 M34 46 q8 -6 16 0" />
					<path d="M42 22 v-6" />
				</g>
			)}
			{game === "bluff" && (
				<g {...common}>
					<rect x="14" y="16" width="36" height="28" rx="6" fill="var(--s-raised)" />
					<path d="M22 26 h20 M22 34 h12" />
					<path d="M44 44 l4 8 -10 -8" fill="var(--s-raised)" />
				</g>
			)}
			{game === "wherefrom" && (
				<g {...common}>
					<path d="M32 50 c-10 -12 -14 -18 -14 -24 a14 14 0 0 1 28 0 c0 6 -4 12 -14 24z" fill="var(--s-raised)" />
					<circle cx="32" cy="26" r="5" fill="var(--s-accent)" />
				</g>
			)}
			{game === "cliche" && (
				<g {...common}>
					<path d="M14 48 V36 M26 48 V22 M38 48 V30 M50 48 V16" strokeWidth="7" stroke="var(--s-raised)" />
					<path d="M14 48 V36 M26 48 V22 M38 48 V30 M50 48 V16" />
				</g>
			)}
			{game === "tour" && (
				<g {...common}>
					<rect x="14" y="14" width="36" height="36" rx="7" fill="var(--s-raised)" />
					<path d="M22 33l7 7 13-14" />
				</g>
			)}
			{game === "telephone" && (
				<g {...common}>
					<path d="M12 22 q10 -10 20 0 t20 0" />
					<path d="M12 34 q10 -10 20 0 t20 0" opacity="0.7" />
					<path d="M12 46 q10 -10 20 0 t20 0" opacity="0.4" />
					<circle cx="52" cy="22" r="3" fill="var(--s-ink)" />
				</g>
			)}
			{game === "painter" && (
				<g {...common}>
					<path d="M32 12 c-26 0 -26 40 0 40 c10 0 2 -10 10 -12 c20 -4 14 -28 -10 -28z" fill="var(--s-raised)" />
					<circle cx="24" cy="25" r="3" fill="var(--s-accent)" />
					<circle cx="37" cy="23" r="3" fill="var(--s-good)" />
					<circle cx="22" cy="38" r="3" fill="var(--s-bot)" />
				</g>
			)}
		</svg>
	);
}

/** Each game's own colour, the same on its icon, its card and its art. */
export const GAME_TONE = {
	impostor: "accent",
	bluff: "sun",
	wherefrom: "pop",
	cliche: "good",
	telephone: "bot",
	tour: "pop",
	painter: "sun",
} as const satisfies Record<GameId, string>;

const BG: Record<GameId, string> = {
	impostor: `var(--s-${GAME_TONE.impostor})`,
	bluff: `var(--s-${GAME_TONE.bluff})`,
	wherefrom: `var(--s-${GAME_TONE.wherefrom})`,
	cliche: `var(--s-${GAME_TONE.cliche})`,
	telephone: `var(--s-${GAME_TONE.telephone})`,
	tour: `var(--s-${GAME_TONE.tour})`,
	painter: `var(--s-${GAME_TONE.painter})`,
};
