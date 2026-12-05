import type { ReactNode } from "react";
import type { FindingsData, PublicProfile } from "../../shared/api";
import { GAMES } from "../../shared/games";
import { type Locale, pick as localized } from "../../shared/locale";
import type { SharedResult } from "../../shared/result";
import { SITE_NAME } from "../../shared/seo";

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

type Style = Record<string, string | number>;
type Child = ReactNode | string | number | false | null | undefined;

/** A tiny element builder: Satori reads plain `{ type, props }` objects, so no JSX runtime is needed on the Worker. */
function h(type: string, style: Style, ...children: Child[]): ReactNode {
	const kids = children.filter((c) => c !== false && c != null);
	return { type, props: { style: { display: "flex", ...style }, children: kids.length === 1 ? kids[0] : kids } } as unknown as ReactNode;
}

const logo = `data:image/svg+xml;utf8,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#ff5a36"/><path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="#fff"/></svg>',
)}`;

function brand(): ReactNode {
	return h(
		"div",
		{ alignItems: "center", gap: 16 },
		{ type: "img", props: { src: logo, width: 56, height: 56, style: { borderRadius: 14 } } } as unknown as ReactNode,
		h("div", { fontSize: 40, letterSpacing: 0.5 }, SITE_NAME),
	);
}

/** A paper-textured page with one chunky offset-shadow card, like the app's own cards. */
function frame(...children: Child[]): ReactNode {
	return h(
		"div",
		{
			width: 1200,
			height: 630,
			padding: 44,
			color: C.ink,
			backgroundColor: C.bg,
			backgroundImage: `radial-gradient(circle at 1px 1px, rgba(31,27,46,0.13) 1.2px, transparent 0), radial-gradient(circle at 15% 10%, rgba(255,210,63,0.45), rgba(255,210,63,0) 35%), radial-gradient(circle at 88% 85%, rgba(61,90,254,0.2), rgba(61,90,254,0) 40%)`,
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
			...children,
		),
	);
}

function chip(text: string, bg: string, fg = C.ink, rotate = 0): ReactNode {
	return h(
		"div",
		{
			padding: "6px 22px",
			fontSize: 28,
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

function tile(value: string, label: string, bg: string, fg = C.ink, rotate = 0): ReactNode {
	return h(
		"div",
		{
			flexDirection: "column",
			flex: 1,
			padding: "14px 28px",
			backgroundColor: bg,
			color: fg,
			border: `5px solid ${C.ink}`,
			borderRadius: 28,
			boxShadow: `7px 7px 0 ${C.ink}`,
			transform: `rotate(${rotate}deg)`,
		},
		h("div", { fontSize: 84, lineHeight: 1.05 }, value),
		h("div", { fontSize: 28, opacity: 0.85 }, label),
	);
}

/** The font has no narrow no-break space, which French titles use before a question mark. */
const pick = (text: Parameters<typeof localized>[0], locale: Locale) => localized(text, locale).replace(/[\u00a0\u202f]/g, " ");

const number = (n: number, locale: Locale) => new Intl.NumberFormat(locale === "de" ? "de-CH" : locale).format(n);
const percent = (x: number) => `${Math.round(x * 100)}%`;

const TEXT: Record<
	Locale,
	{
		tagline: string;
		findings: string;
		findingsSub: string;
		right: string;
		rounds: string;
		cantons: string;
		catch: string;
		accuracy: string;
		votes: string;
		beat: string;
		lost: string;
		of: string;
		play: string;
	}
> = {
	en: {
		tagline: "Catch the AI. Fool the AI.",
		findings: "Findings",
		findingsSub: "How well does Apertus know Switzerland?",
		right: "Apertus got right",
		rounds: "rounds played",
		cantons: "cantons covered",
		catch: "Catching Apertus",
		accuracy: "accuracy",
		votes: "votes",
		beat: "Beat Apertus!",
		lost: "Apertus won this time",
		of: "of",
		play: "Play free at",
	},
	fr: {
		tagline: "Piège l'IA. Trompe l'IA.",
		findings: "Découvertes",
		findingsSub: "Apertus connaît-il bien la Suisse ?",
		right: "réponses justes d'Apertus",
		rounds: "parties jouées",
		cantons: "cantons couverts",
		catch: "Sur la piste d'Apertus",
		accuracy: "précision",
		votes: "votes",
		beat: "A battu Apertus !",
		lost: "Apertus a gagné cette fois",
		of: "sur",
		play: "Jouez gratuitement sur",
	},
	de: {
		tagline: "Erwische die KI. Täusche die KI.",
		findings: "Erkenntnisse",
		findingsSub: "Wie gut kennt Apertus die Schweiz?",
		right: "Treffer von Apertus",
		rounds: "gespielte Runden",
		cantons: "Kantone abgedeckt",
		catch: "Apertus auf der Spur",
		accuracy: "Trefferquote",
		votes: "Stimmen",
		beat: "Apertus geschlagen!",
		lost: "Diesmal gewann Apertus",
		of: "von",
		play: "Gratis spielen auf",
	},
	it: {
		tagline: "Scova l'IA. Inganna l'IA.",
		findings: "Scoperte",
		findingsSub: "Quanto conosce la Svizzera Apertus?",
		right: "risposte giuste di Apertus",
		rounds: "partite giocate",
		cantons: "cantoni coperti",
		catch: "Sulle tracce di Apertus",
		accuracy: "precisione",
		votes: "voti",
		beat: "Ha battuto Apertus!",
		lost: "Stavolta ha vinto Apertus",
		of: "su",
		play: "Gioca gratis su",
	},
};

export function siteCard(host: string, locale: Locale): ReactNode {
	const t = TEXT[locale];
	const colors = [C.accent, C.pop, C.sun, C.bot, C.good];
	const light = new Set([C.accent, C.sun]);
	return frame(
		h(
			"div",
			{ flexDirection: "column", gap: 14 },
			h("div", { fontSize: 92, lineHeight: 1.05, color: C.accent }, t.tagline),
			h("div", { fontSize: 34, color: C.muted }, GAME_LINE[locale]),
		),
		h(
			"div",
			{ gap: 16, flexWrap: "wrap" },
			...Object.values(GAMES).map((g, i) => {
				const bg = colors[i] as string;
				return chip(pick(g.name, locale), bg, light.has(bg) ? C.ink : "#fff", i % 2 ? 2 : -2);
			}),
		),
		h("div", { fontSize: 26, color: C.muted }, `${t.play} ${host}`),
	);
}

const GAME_LINE: Record<Locale, string> = {
	en: "Party games where one player is an AI.",
	fr: "Des jeux de soirée où l'un des joueurs est une IA.",
	de: "Partyspiele, bei denen eine Mitspielerin eine KI ist.",
	it: "Giochi in compagnia in cui uno dei giocatori è un'IA.",
};

export function findingsCard(data: FindingsData, locale: Locale): ReactNode {
	const t = TEXT[locale];
	return frame(
		h(
			"div",
			{ flexDirection: "column", gap: 10 },
			h("div", { fontSize: 100, lineHeight: 1.05, color: C.accent }, t.findings),
			h("div", { fontSize: 38, color: C.muted }, t.findingsSub),
		),
		h(
			"div",
			{ gap: 28 },
			tile(percent(data.totals.score), t.right, C.sun, C.ink, -1.5),
			tile(number(data.totals.rounds, locale), t.rounds, C.pop, "#fff", 1),
			tile(String(data.totals.cantons), t.cantons, C.bot, "#fff", -1),
		),
	);
}

export function profileCard(profile: PublicProfile, locale: Locale): ReactNode {
	const t = TEXT[locale];
	const favourite = profile.byGame[0];
	return frame(
		h(
			"div",
			{ flexDirection: "column", gap: 10 },
			h("div", { fontSize: 32, color: C.muted }, t.catch),
			h("div", { fontSize: profile.handle.length > 14 ? 68 : 90, lineHeight: 1.05, color: C.accent }, `@${profile.handle}`),
			h(
				"div",
				{ gap: 16 },
				profile.canton ? chip(profile.canton, C.sun, C.ink, -2) : false,
				favourite ? chip(pick(GAMES[favourite.game].name, locale), C.pop, "#fff", 2) : false,
			),
		),
		h(
			"div",
			{ gap: 28 },
			tile(number(profile.rounds, locale), t.rounds, C.sun, C.ink, -1.5),
			tile(profile.votes ? percent(profile.rate) : "-", t.accuracy, C.pop, "#fff", 1),
			tile(number(profile.votes, locale), t.votes, C.bot, "#fff", -1),
		),
	);
}

export function resultCard(r: SharedResult): ReactNode {
	const t = TEXT[r.locale];
	const game = pick(GAMES[r.game].name, r.locale);
	return frame(
		h(
			"div",
			{ justifyContent: "space-between", alignItems: "center" },
			h(
				"div",
				{ flexDirection: "column", gap: 6 },
				h("div", { fontSize: 44, color: C.muted }, r.name ? `${r.name} · ${game}` : game),
				h(
					"div",
					{ alignItems: "baseline", gap: 24 },
					h("div", { fontSize: 210, lineHeight: 1, color: r.place === 1 ? C.accent : C.ink }, `#${r.place}`),
					h("div", { fontSize: 56, color: C.muted }, `${t.of} ${r.of}`),
				),
			),
			h(
				"div",
				{
					padding: 26,
					backgroundColor: r.beat ? C.sun : C.bot,
					border: `6px solid ${C.ink}`,
					borderRadius: 48,
					boxShadow: `10px 10px 0 ${C.ink}`,
					transform: "rotate(7deg)",
					marginRight: 40,
				},
				{ type: "img", props: { src: logo, width: 190, height: 190, style: { borderRadius: 40 } } } as unknown as ReactNode,
			),
		),
		h(
			"div",
			{
				alignSelf: "flex-start",
				padding: "12px 36px",
				fontSize: 54,
				color: r.beat ? C.ink : "#fff",
				backgroundColor: r.beat ? C.sun : C.bot,
				border: `5px solid ${C.ink}`,
				borderRadius: 999,
				boxShadow: `7px 7px 0 ${C.ink}`,
				transform: `rotate(${r.beat ? -2 : 1.5}deg)`,
			},
			r.beat ? t.beat : t.lost,
		),
	);
}
