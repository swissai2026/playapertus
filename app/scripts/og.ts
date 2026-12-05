/**
 * Draws the site's social card, one per language, into public/og/{locale}.png.
 * Runs before every build: every page shares these static cards.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import type { ReactNode } from "react";
import satori from "satori";
import { GAMES } from "../src/shared/games";
import { LOCALES, type Locale, pick as localized } from "../src/shared/locale";
import { SITE_NAME } from "../src/shared/seo";

const HOST = "playapertus.ch";
const WIDTH = 1200;
const HEIGHT = 630;
const OUT = "public/og";

/** The "fete" style's palette, in its light scheme. */
const C = {
	bg: "#fbf3e4",
	surface: "#fffdf8",
	ink: "#1f1b2e",
	muted: "#6d6680",
	accent: "#ff5a36",
	pop: "#3d5afe",
	sun: "#ffd23f",
	bot: "#844dff",
	good: "#0f7e4c",
};

const TEXT: Record<Locale, { tagline: string; games: string; play: string }> = {
	en: { tagline: "Catch the AI. Fool the AI.", games: "Party games where one player is an AI.", play: "Play free at" },
	fr: {
		tagline: "Piège l'IA. Trompe l'IA.",
		games: "Des jeux de soirée où l'un des joueurs est une IA.",
		play: "Jouez gratuitement sur",
	},
	de: {
		tagline: "Erwisch die KI. Täusch die KI.",
		games: "Partyspiele, bei denen eine Mitspielerin eine KI ist.",
		play: "Gratis spielen auf",
	},
	it: { tagline: "Scova l'IA. Inganna l'IA.", games: "Giochi in compagnia in cui uno dei giocatori è un'IA.", play: "Gioca gratis su" },
};

type Style = Record<string, string | number>;
type Child = ReactNode | string | number | false | null | undefined;

/** A tiny element builder: Satori reads plain `{ type, props }` objects, so no JSX runtime is needed. */
function h(type: string, style: Style, ...children: Child[]): ReactNode {
	const kids = children.filter((c) => c !== false && c != null);
	return { type, props: { style: { display: "flex", ...style }, children: kids.length === 1 ? kids[0] : kids } } as unknown as ReactNode;
}

/** The font has no narrow no-break space, which French titles use before a question mark. */
const pick = (text: Parameters<typeof localized>[0], locale: Locale) => localized(text, locale).replace(/[  ]/g, " ");

const logo = `data:image/png;base64,${readFileSync("public/icons/icon-192.png").toString("base64")}`;

/** The site's lockup: the mark, then "Play" scribbled in coral brush, tilted, beside the name. */
function brand(): ReactNode {
	const [play, name] = SITE_NAME.split(" ");
	return h(
		"div",
		{ alignItems: "center", gap: 16 },
		{ type: "img", props: { src: logo, width: 72, height: 72 } } as unknown as ReactNode,
		h(
			"div",
			{ alignItems: "center", gap: 10, fontSize: 40, letterSpacing: 0.5 },
			h(
				"div",
				{
					fontFamily: "Caveat Brush",
					fontSize: 48,
					color: C.accent,
					// Satori draws no text stroke: a ring of hairline shadows thickens the brush the same way.
					textShadow: [-1, 1].flatMap((x) => [-1, 1].map((y) => `${x * 0.7}px ${y * 0.7}px 0 ${C.accent}`)).join(", "),
					transform: "rotate(-6deg) translateY(-2px)",
				},
				play,
			),
			h("div", {}, name),
		),
	);
}

function chip(text: string, bg: string, fg: string, rotate: number): ReactNode {
	return h(
		"div",
		{
			padding: "4px 18px",
			fontSize: 24,
			color: fg,
			backgroundColor: bg,
			border: `4px solid ${C.ink}`,
			borderRadius: 999,
			boxShadow: `4px 4px 0 ${C.ink}`,
			transform: `rotate(${rotate}deg)`,
		},
		text,
	);
}

/** A paper-textured page with one chunky offset-shadow card, like the app's own cards. */
function card(locale: Locale): ReactNode {
	const t = TEXT[locale];
	const colors = [C.accent, C.pop, C.sun, C.bot, C.good];
	const light = new Set([C.accent, C.sun]);
	return h(
		"div",
		{
			width: WIDTH,
			height: HEIGHT,
			padding: 44,
			color: C.ink,
			backgroundColor: C.bg,
			backgroundImage:
				"radial-gradient(circle at 1px 1px, rgba(31,27,46,0.13) 1.2px, transparent 0), radial-gradient(circle at 15% 10%, rgba(255,210,63,0.45), rgba(255,210,63,0) 35%), radial-gradient(circle at 88% 85%, rgba(61,90,254,0.2), rgba(61,90,254,0) 40%)",
			backgroundSize: "22px 22px, 100% 100%, 100% 100%",
		},
		h(
			"div",
			{
				flexDirection: "column",
				justifyContent: "space-between",
				width: "100%",
				height: "100%",
				padding: "30px 52px",
				backgroundColor: C.surface,
				border: `6px solid ${C.ink}`,
				borderRadius: 36,
				boxShadow: `14px 14px 0 ${C.ink}`,
			},
			brand(),
			h(
				"div",
				{ flexDirection: "column", gap: 14 },
				h("div", { fontSize: 66, lineHeight: 1.05, color: C.accent }, t.tagline),
				h("div", { fontSize: 34, color: C.muted }, t.games),
			),
			h(
				"div",
				{ gap: 14, flexWrap: "wrap" },
				...Object.values(GAMES).map((g, i) => {
					const bg = colors[i % colors.length] as string;
					return chip(pick(g.name, locale), bg, light.has(bg) ? C.ink : "#fff", i % 2 ? 2 : -2);
				}),
			),
			h("div", { fontSize: 26, color: C.muted }, `${t.play} ${HOST}`),
		),
	);
}

const require = createRequire(import.meta.url);
await initWasm(readFileSync(require.resolve("@resvg/resvg-wasm/index_bg.wasm")));
const font = readFileSync(require.resolve("@fontsource/bagel-fat-one/files/bagel-fat-one-latin-400-normal.woff"));
const hand = readFileSync(require.resolve("@fontsource/caveat-brush/files/caveat-brush-latin-400-normal.woff"));

mkdirSync(OUT, { recursive: true });
for (const locale of LOCALES) {
	const svg = await satori(card(locale), {
		width: WIDTH,
		height: HEIGHT,
		fonts: [
			{ name: "Bagel Fat One", data: font, weight: 400, style: "normal" },
			{ name: "Caveat Brush", data: hand, weight: 400, style: "normal" },
		],
	});
	writeFileSync(`${OUT}/${locale}.png`, new Resvg(svg, { fitTo: { mode: "width", value: WIDTH } }).render().asPng());
}
console.log(`og: ${LOCALES.length} cards in ${OUT}`);
