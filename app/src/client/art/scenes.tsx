import type { ReactNode } from "react";
import type { GameId } from "../../shared/games";
import { useStyle } from "../styles/StyleProvider";
import { type Kit, makeKit } from "./kit";

export type Scene = GameId | "home" | "idle" | "nodata" | "lost" | "waiting";

const at = (x: number, y: number, s: number) => `translate(${x} ${y}) scale(${s})`;

function person(k: Kit, x: number, y: number, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.path("M-28 32q0-26 28-26t28 26z", "pop")}
			{k.disc(0, -10, 17, "raised")}
			{k.line("M-6 -8v1M6 -8v1")}
			{k.line("M-5 0q5 4 10 0")}
		</>,
	);
}

function bot(k: Kit, x: number, y: number, s = 1, mood: "awake" | "asleep" | "lost" = "awake") {
	return k.g(
		at(x, y, s),
		<>
			{k.line("M0 -24v-12")}
			{k.disc(0, -40, 5, "sun")}
			{k.rect(-20, 18, 40, 16, "bot")}
			{k.rect(-26, -24, 52, 44, "bot")}
			{mood === "asleep" ? (
				k.line("M-16 -4h10M6 -4h10")
			) : mood === "lost" ? (
				k.line("M-15 -9l8 8M-7 -9l-8 8M7 -9l8 8M15 -9l-8 8")
			) : (
				<>
					{k.disc(-11, -4, 6, "raised")}
					{k.disc(11, -4, 6, "raised")}
				</>
			)}
			{k.line(mood === "awake" ? "M-9 9q9 6 18 0" : "M-8 10h16")}
		</>,
	);
}

function bubble(k: Kit, x: number, y: number, w: number, h: number, tone: "raised" | "sun" | "pop" = "raised", lines = 2) {
	const tail = `M${x + 14} ${y + h - 2}l-4 12l16 -12z`;
	return (
		<>
			{k.path(tail, tone)}
			{k.rect(x, y, w, h, tone)}
			{lines >= 1 && k.line(`M${x + 10} ${y + h * 0.36}h${w - 20}`, { faint: true })}
			{lines >= 2 && k.line(`M${x + 10} ${y + h * 0.66}h${(w - 20) * 0.6}`, { faint: true })}
		</>
	);
}

function qmark(k: Kit, x: number, y: number, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.line("M-9 -10q0-12 9-12t9 10q0 6-9 10v6")}
			{k.disc(0, 16, 2.5, "accent")}
		</>,
	);
}

const MAP = "M30 82L48 58L82 52L104 38L136 46L168 62L176 90L150 110L118 106L96 120L62 114L40 102Z";

const SCENES: Record<Scene, (k: Kit) => ReactNode> = {
	impostor: (k) => (
		<>
			{bubble(k, 18, 12, 72, 40)}
			{bubble(k, 110, 12, 72, 40)}
			{person(k, 54, 100)}
			{bot(k, 146, 100)}
			{k.disc(176, 132, 11, "sun")}
			{k.line("M168 140l-10 10")}
		</>
	),
	bluff: (k) => (
		<>
			{k.g(
				"rotate(-18 100 128)",
				<>
					{k.rect(68, 28, 62, 92, "raised")}
					{k.line("M78 48h40M78 60h28", { faint: true })}
				</>,
			)}
			{k.g(
				"rotate(18 100 128)",
				<>
					{k.rect(70, 28, 62, 92, "raised")}
					{k.line("M80 48h40M80 60h28", { faint: true })}
				</>,
			)}
			{k.rect(69, 24, 62, 96, "sun")}
			{qmark(k, 100, 66, 1.5)}
			{k.disc(160, 36, 15, "good")}
			{k.line("M153 36l5 5l9 -10")}
		</>
	),
	wherefrom: (k) => (
		<>
			{k.path(MAP, "raised")}
			{k.line("M82 52L90 82L118 106M104 38L120 76L172 72M48 58L90 82L62 114", { faint: true })}
			{k.line("M14 136q40 -26 76 -8", { dash: true })}
			{k.path("M120 84c-15 -17 -21 -25 -21 -34a21 21 0 0 1 42 0c0 9 -6 17 -21 34z", "accent")}
			{k.disc(120, 50, 8, "raised")}
		</>
	),
	cliche: (k) => (
		<>
			{k.rect(28, 84, 30, 40, "good")}
			{k.rect(68, 54, 30, 70, "sun")}
			{k.rect(108, 70, 30, 54, "accent")}
			{k.rect(148, 34, 30, 90, "pop")}
			{k.line("M14 126H186")}
			{k.disc(30, 36, 8, "bot")}
			{k.disc(50, 36, 8, "bot")}
			{k.line("M36 38q0 12 -9 16M56 38q0 12 -9 16")}
		</>
	),
	telephone: (k) => (
		<>
			{bubble(k, 16, 8, 48, 32)}
			{bubble(k, 76, 18, 48, 32, "sun", 1)}
			{bubble(k, 136, 8, 48, 32, "pop", 0)}
			{k.line("M150 24q6 -8 12 0t12 0")}
			{k.line("M48 108q13 -22 26 0t26 0t26 0t26 0")}
			{k.rect(12, 86, 36, 44, "sun")}
			{k.rect(152, 86, 36, 44, "bot")}
			{k.line("M20 100h20M160 100h20", { faint: true })}
		</>
	),
	home: (k) => (
		<>
			{k.path("M0 150L46 92L72 114L100 56L128 102L152 84L200 150z", "raised")}
			{k.line("M100 56V26")}
			{k.path("M100 26L124 33L100 42z", "accent")}
			{k.line("M100 56l-10 18l10 -6l10 10l6 -14", { faint: true })}
			{person(k, 44, 118, 0.62)}
			{bot(k, 156, 118, 0.62)}
		</>
	),
	idle: (k) => (
		<>
			{k.line("M20 142H180")}
			{bot(k, 90, 92, 1.1, "asleep")}
			{k.line("M132 44h14l-14 14h14M150 28h10l-10 10h10", { tone: "bot" })}
			{k.rect(150, 100, 30, 24, "raised")}
			{k.line("M156 110h18M156 118h10", { faint: true })}
		</>
	),
	nodata: (k) => (
		<>
			{k.path(MAP, "raised")}
			{k.line("M82 52L90 82L118 106", { faint: true, dash: true })}
			{k.disc(128, 82, 24, "sun")}
			{k.line("M146 100l22 24")}
			{k.line("M120 76q0 -8 8 -8t8 7q0 5 -8 8", { faint: true })}
		</>
	),
	lost: (k) => (
		<>
			{k.line("M20 140H180")}
			{bot(k, 62, 92, 1, "lost")}
			{qmark(k, 108, 40, 0.9)}
			{qmark(k, 26, 44, 0.7)}
			{k.rect(142, 36, 8, 104, "pop")}
			{k.path("M150 44h30l10 10l-10 10h-30z", "accent")}
			{k.path("M142 74h-30l-10 10l10 10h30z", "sun")}
		</>
	),
	waiting: (k) => (
		<>
			{k.ring(30, 54, 16)}
			{k.ring(170, 54, 16)}
			{k.ring(52, 116, 16)}
			{k.ring(148, 116, 16)}
			{k.line("M24 54h12M30 48v12M164 54h12M170 48v12M46 116h12M52 110v12M142 116h12M148 110v12", { faint: true })}
			{bot(k, 100, 76, 0.85)}
		</>
	),
};

/** A hand-drawn scene in the current style's visual language, coloured by its tokens. */
export function Art({ scene, className }: { scene: Scene; className?: string }) {
	const kit = makeKit(useStyle().avatar);
	return (
		<svg
			viewBox="0 0 200 150"
			className={className}
			style={kit.style}
			shapeRendering={kit.crisp ? "crispEdges" : undefined}
			preserveAspectRatio="xMidYMid meet"
			aria-hidden
			focusable="false"
		>
			{SCENES[scene](kit)}
		</svg>
	);
}

export function GameArt({ game, className }: { game: GameId; className?: string }) {
	return <Art scene={game} className={className} />;
}
