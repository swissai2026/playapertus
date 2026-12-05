import type { ReactNode } from "react";
import type { GameId } from "../../shared/games";
import { GAME_TONE } from "../games/icons";
import { useStyle } from "../styles/StyleProvider";
import { type Kit, makeKit, type Tone } from "./kit";
import { SWISS_H, SWISS_LAKES, SWISS_OUTLINE, SWISS_PLACES, SWISS_W } from "./swiss";

export type Scene = GameId | "home" | "idle" | "nodata" | "lost" | "waiting";

const W = 400;
const H = 200;

const SCENE_TONE: Record<Scene, Tone> = {
	...GAME_TONE,
	home: "accent",
	idle: "bot",
	nodata: "pop",
	lost: "sun",
	waiting: "bot",
};

const at = (x: number, y: number, s = 1) => `translate(${x} ${y}) scale(${s})`;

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

/** The Play Apertus robot in the style's own hand: ear pads, a screen face and a party hat. Stands on y + 34. */
function bot(k: Kit, x: number, y: number, s = 1, mood: "awake" | "asleep" | "lost" = "awake") {
	return k.g(
		at(x, y, s),
		<>
			{k.path("M-12 -10L3 -32L11 -10Z", "sun")}
			{k.line("M-7 -18L7 -20", { tone: "pop" })}
			{k.disc(3, -33, 4, "accent")}
			{k.rect(-32, 2, 10, 20, "pop")}
			{k.rect(22, 2, 10, 20, "pop")}
			{k.rect(-26, -10, 52, 44, "bot")}
			{k.rect(-19, -3, 38, 30, "raised")}
			{mood === "asleep" ? (
				<>
					{k.line("M-13 9h8M5 9h8")}
					{k.line("M-5 19h10")}
				</>
			) : mood === "lost" ? (
				<>
					{k.line("M-13 6l6 6M-7 6l-6 6M7 6l6 6M13 6l-6 6")}
					{k.line("M-5 20h10")}
				</>
			) : (
				<>
					{k.disc(-8, 8, 3, "ink")}
					{k.line("M4 10q4 -5 8 0")}
					{k.path("M-7 16q7 8 14 0z", "accent")}
				</>
			)}
		</>,
	);
}

/** A speech bubble whose tail hangs from `tailX`. */
function bubble(k: Kit, x: number, y: number, w: number, h: number, tailX: number, label?: string, size = 13) {
	return (
		<>
			{k.path(`M${tailX} ${y + h - 2}l-5 12l17 -12z`, "raised")}
			{k.rect(x, y, w, h, "raised")}
			{label ? k.text(x + w / 2, y + h / 2 + size * 0.35, label, size) : k.line(`M${x + 12} ${y + h / 2}h${w - 24}`, { faint: true })}
		</>
	);
}

/** The Swiss cross on a tile: the one flag in the picture. */
function flag(k: Kit, x: number, y: number, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.rect(-13, -13, 26, 26, "accent")}
			{k.path("M-3 -9h6v6h6v6h-6v6h-6v-6h-6v-6h6z", "raised")}
		</>,
	);
}

function pin(k: Kit, x: number, y: number, tone: Tone, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.path("M0 0c-9 -11 -13 -17 -13 -23a13 13 0 0 1 26 0c0 6 -4 12 -13 23z", tone)}
			{k.disc(0, -23, 5, "raised")}
		</>,
	);
}

function cowbell(k: Kit, x: number, y: number, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.line("M-6 -14q6 -12 12 0")}
			{k.path("M-10 12l4 -26h12l4 26z", "sun")}
			{k.line("M-10 12h20")}
			{k.disc(0, 17, 3.5, "raised")}
		</>,
	);
}

function chalet(k: Kit, x: number, y: number, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.rect(-15, -4, 30, 22, "raised")}
			{k.path("M-21 -2L0 -19L21 -2z", "accent")}
			{k.rect(-9, 4, 8, 7, "pop")}
			{k.rect(3, 6, 7, 12, "sun")}
		</>,
	);
}

function train(k: Kit, x: number, y: number, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.rect(-62, -22, 58, 24, "accent")}
			{k.rect(0, -22, 58, 24, "accent")}
			{k.rect(-54, -16, 10, 9, "raised")}
			{k.rect(-38, -16, 10, 9, "raised")}
			{k.rect(-22, -16, 10, 9, "raised")}
			{k.rect(8, -16, 10, 9, "raised")}
			{k.rect(24, -16, 10, 9, "raised")}
			{k.rect(40, -16, 10, 9, "raised")}
			{k.disc(-46, 5, 4, "raised")}
			{k.disc(-18, 5, 4, "raised")}
			{k.disc(18, 5, 4, "raised")}
			{k.disc(46, 5, 4, "raised")}
		</>,
	);
}

/** Switzerland's real outline and lakes in a box centred on (cx, cy) and `s` wide per map unit; `place` projects a named place into the scene. */
function swissMap(k: Kit, cx: number, cy: number, s: number) {
	const x0 = cx - (SWISS_W / 2) * s;
	const y0 = cy - (SWISS_H / 2) * s;
	const place = (name: keyof typeof SWISS_PLACES): [number, number] => {
		const [px, py] = SWISS_PLACES[name];
		return [x0 + px * s, y0 + py * s];
	};
	const shape = k.g(
		at(x0, y0, s),
		<>
			{k.path(SWISS_OUTLINE, "raised")}
			{SWISS_LAKES.map((d) => k.path(d, "bot"))}
		</>,
	);
	return { shape, place };
}

function arrow(k: Kit, x1: number, y1: number, x2: number, y2: number) {
	const a = Math.atan2(y2 - y1, x2 - x1);
	const head = (da: number) => `L${(x2 - 8 * Math.cos(a + da)).toFixed(1)} ${(y2 - 8 * Math.sin(a + da)).toFixed(1)}`;
	return k.line(`M${x1} ${y1}L${x2} ${y2}M${x2} ${y2}${head(0.5)}M${x2} ${y2}${head(-0.5)}`);
}

function magnifier(k: Kit, x: number, y: number, s = 1) {
	return k.g(
		at(x, y, s),
		<>
			{k.line("M9 9l14 14")}
			{k.disc(0, 0, 13, "raised")}
		</>,
	);
}

const PERCENT = [61, 21, 9];

const ALPS_FAR = "M0 128L48 88L74 104L132 38L178 98L206 80L262 128L318 92L360 112L400 96V200H0z";

const SCENES: Record<Scene, (k: Kit) => ReactNode> = {
	impostor: (k) => (
		<>
			{bubble(k, 58, 12, 120, 30, 84, "Hoi zäme!")}
			{bubble(k, 128, 50, 132, 30, 166, "Ciao, tutto bene?", 12)}
			{bubble(k, 226, 88, 130, 30, 312, "Greetings, humans!", 12)}
			{person(k, 90, 172, 0.6)}
			{person(k, 160, 172, 0.6)}
			{person(k, 230, 172, 0.6)}
			{bot(k, 315, 172, 0.6)}
			{k.ring(315, 166, 36)}
			{magnifier(k, 272, 152, 0.9)}
		</>
	),
	bluff: (k) => (
		<>
			{k.g(
				"rotate(-15 200 172)",
				<>
					{k.rect(86, 26, 98, 124, "raised")}
					{k.text(135, 56, "A", 22)}
					{k.line("M104 78h62M104 94h44", { faint: true })}
				</>,
			)}
			{k.g(
				"rotate(15 200 172)",
				<>
					{k.rect(216, 26, 98, 124, "raised")}
					{k.text(265, 56, "B", 22)}
					{k.line("M234 78h62M234 94h44", { faint: true })}
				</>,
			)}
			{k.rect(140, 14, 120, 140, "raised")}
			{k.rect(140, 14, 120, 24, "sun")}
			{k.text(200, 78, "Znüni", 30)}
			{k.line("M158 92h84", { faint: true })}
			{k.text(200, 140, "?", 44)}
			{k.disc(322, 52, 15, "good")}
			{k.line("M315 52l5 5l9 -10")}
			{cowbell(k, 62, 148, 1.3)}
			{flag(k, 340, 150, 0.9)}
		</>
	),
	wherefrom: (k) => {
		const map = swissMap(k, 200, 100, 0.3);
		const [bx, by] = map.place("bern");
		const [cx, cy] = map.place("chur");
		return (
			<>
				{map.shape}
				{k.line(`M${bx} ${by}Q${(bx + cx) / 2} ${by - 44} ${cx} ${cy}`, { dash: true })}
				{k.rect((bx + cx) / 2 - 24, by - 36, 48, 20, "raised")}
				{k.text((bx + cx) / 2, by - 22, "112 km", 11)}
				{pin(k, cx, cy, "sun", 0.9)}
				{pin(k, bx, by, "accent", 1.1)}
				{flag(k, 54, 40, 0.9)}
			</>
		);
	},
	cliche: (k) => (
		<>
			{k.rect(56, 18, 288, 50, "raised")}
			{k.text(72, 52, "Swiss trains are", 20, { anchor: "start", width: 158 })}
			{k.line("M242 53H328")}
			{[
				[140, "accent", "punctual", "1"],
				[96, "sun", "pricey", "2"],
				[56, "pop", "clean", "3"],
			].map(([w, tone, word, rank], i) => {
				const y = 82 + i * 38;
				return (
					<g key={word as string}>
						{k.disc(74, y + 12, 12, "raised")}
						{k.text(74, y + 17, rank as string, 14)}
						{k.rect(98, y, w as number, 24, tone as Tone)}
						{k.text(98 + (w as number) + 10, y + 18, word as string, 15, { anchor: "start" })}
						{k.text(344, y + 18, `${PERCENT[i]}%`, 14, { anchor: "end" })}
					</g>
				);
			})}
		</>
	),
	telephone: (k) => {
		const nodes = [
			{ cx: 85, cy: 52, word: "Grüezi", tag: "DE" },
			{ cx: 162, cy: 106, word: "Salut", tag: "FR" },
			{ cx: 238, cy: 52, word: "Ciao", tag: "IT" },
			{ cx: 315, cy: 106, word: "Allegra", tag: "RM" },
		];
		return (
			<>
				{k.path("M0 188L60 164L104 178L162 156L226 180L288 160L346 178L400 166V200H0z", "raised")}
				{nodes.map((n, i) => {
					const next = nodes[i + 1];
					const down = n.cy < 80;
					const tagY = down ? n.cy - 18 - 22 : n.cy + 18 + 6;
					return (
						<g key={n.tag}>
							{next &&
								(down
									? arrow(k, n.cx + 20, n.cy + 20, next.cx - 16, next.cy - 20)
									: arrow(k, n.cx + 20, n.cy - 20, next.cx - 16, next.cy + 20))}
							{k.rect(n.cx - 36, n.cy - 18, 72, 36, "raised")}
							{k.text(n.cx, n.cy + 5, n.word, 15)}
							{k.rect(n.cx - 15, tagY, 30, 16, "raised")}
							{k.text(n.cx, tagY + 12.5, n.tag, 11)}
						</g>
					);
				})}
				{chalet(k, 52, 172, 0.55)}
			</>
		);
	},
	tour: (k) => (
		<>
			{bot(k, 70, 150, 0.8)}
			{k.path("M112 118l-10 20l30 -20z", "raised")}
			{k.rect(112, 16, 256, 106, "raised")}
			{k.rect(112, 16, 256, 28, "sun")}
			{k.text(240, 38, "Zmorge", 20)}
			{k.line("M132 68h216M132 86h170M132 104h110", { faint: true })}
			{k.disc(180, 160, 20, "good")}
			{k.line("M171 160l7 7l13 -14")}
			{k.disc(250, 160, 20, "accent")}
			{k.line("M241 151l18 18M259 151l-18 18")}
			{k.disc(320, 160, 20, "raised")}
			{k.text(320, 170, "?", 26)}
			{flag(k, 372, 160, 0.7)}
		</>
	),
	painter: (k) => (
		<>
			{k.rect(110, 18, 180, 150, "raised")}
			{k.path("M130 150L185 60L215 105L235 82L270 150z", "pop")}
			{k.disc(252, 50, 15, "sun")}
			{k.disc(62, 70, 17, "accent")}
			{k.disc(74, 122, 13, "good")}
			{k.disc(338, 96, 20, "sun")}
			{k.line("M62 70L74 122M338 96L252 50M74 122L185 60", { dash: true })}
		</>
	),
	home: (k) => (
		<>
			{k.disc(322, 44, 17, "sun")}
			{k.path(ALPS_FAR, "pop")}
			{k.path("M132 38L146 62L137 56L131 66L124 56L115 63z", "raised")}
			{k.path("M206 80L218 98L210 94L205 101L198 94L190 99z", "raised")}
			{k.line("M132 38V18")}
			{flag(k, 141, 20, 0.5)}
			{k.path("M0 168Q60 138 140 156T290 150T400 146V200H0z", "good")}
			{k.path("M140 184Q200 174 262 184Q200 198 140 184z", "pop")}
			{chalet(k, 50, 152)}
			{train(k, 334, 177, 0.7)}
			{k.line("M270 183H400")}
			{person(k, 172, 146, 0.5)}
			{bot(k, 214, 146, 0.5)}
		</>
	),
	idle: (k) => (
		<>
			{k.path("M0 150L60 100L96 128L150 78L208 130L262 96L320 134L400 92V200H0z", "raised")}
			{k.path("M0 176Q100 156 200 172T400 164V200H0z", "good")}
			{bot(k, 200, 124, 1.15, "asleep")}
			{k.text(266, 78, "z", 22)}
			{k.text(284, 56, "Z", 28)}
			{k.text(306, 30, "z", 20)}
			{chalet(k, 70, 160)}
		</>
	),
	nodata: (k) => {
		const map = swissMap(k, 200, 100, 0.27);
		const [x, y] = map.place("zurich");
		return (
			<>
				{map.shape}
				{magnifier(k, x + 40, y + 20, 1.5)}
				{k.text(x + 40, y + 28, "?", 22)}
				{flag(k, 54, 40, 0.9)}
			</>
		);
	},
	lost: (k) => (
		<>
			{k.path(ALPS_FAR, "raised")}
			{k.path("M0 172Q100 150 200 166T400 156V200H0z", "good")}
			{bot(k, 110, 134, 1.1, "lost")}
			{k.text(176, 62, "?", 40)}
			{k.text(66, 62, "?", 28)}
			{k.rect(266, 56, 8, 130, "raised")}
			{k.path("M274 66h56l12 10l-12 10h-56z", "sun")}
			{k.path("M266 98h-56l-12 10l12 10h56z", "accent")}
		</>
	),
	waiting: (k) => (
		<>
			{k.ring(104, 58, 20)}
			{k.ring(296, 58, 20)}
			{k.ring(136, 150, 20)}
			{k.ring(264, 150, 20)}
			{k.line("M96 58h16M104 50v16M288 58h16M296 50v16M128 150h16M136 142v16M256 150h16M264 142v16")}
			{bot(k, 200, 102, 0.95)}
			{flag(k, 340, 40, 0.8)}
			{cowbell(k, 62, 40, 1)}
		</>
	),
};

/** A scene drawn in the current style's visual language, coloured by its tokens, on a tinted stage in the scene's own tone. Always 2:1. */
export function Art({ scene, className, bleed = false }: { scene: Scene; className?: string; bleed?: boolean }) {
	const kit = makeKit(useStyle().avatar);
	return (
		<svg
			viewBox={`0 0 ${W} ${H}`}
			className={className}
			style={{ display: "block", aspectRatio: `${W} / ${H}`, borderRadius: bleed ? 0 : "var(--s-radius-card)" }}
			shapeRendering={kit.crisp ? "crispEdges" : undefined}
			preserveAspectRatio="xMidYMid slice"
			aria-hidden
			focusable="false"
		>
			{kit.stage(SCENE_TONE[scene], W, H)}
			<g style={kit.style}>{SCENES[scene](kit)}</g>
		</svg>
	);
}

export function GameArt({ game, className, bleed }: { game: GameId; className?: string; bleed?: boolean }) {
	return <Art scene={game} className={className} bleed={bleed} />;
}
