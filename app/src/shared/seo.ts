import { GAMES } from "./games";
import { type Locale, pick } from "./locale";
import { decodeResult } from "./result";

export const SITE_NAME = "Apertus Party";

export interface PageMeta {
	title: string;
	description: string;
	/** Canonical path, without origin. */
	path: string;
	noindex: boolean;
	/** Path of the social card, query included. */
	image: string;
}

interface Copy {
	home: [string, string];
	atlas: [string, string];
	daily: [string, string];
	me: [string, string];
	privacy: [string, string];
	terms: [string, string];
	party: [string, string];
	notFound: [string, string];
	profile: (handle: string) => [string, string];
	result: (game: string, place: number, of: number, beat: boolean, name: string) => [string, string];
}

const COPY: Record<Locale, Copy> = {
	en: {
		home: [
			"Apertus Party: catch the AI, fool the AI",
			"Party games where one player is an AI. Catch it, and map what it doesn't know about Switzerland.",
		],
		atlas: [
			"The Atlas: how well does Apertus know Switzerland?",
			"Every round anyone plays adds to a live, open map of what the Swiss LLM Apertus knows, canton by canton.",
		],
		daily: ["Daily puzzle", "One puzzle a day, the same for everyone. Can you tell what Apertus got wrong? Takes a minute."],
		me: ["My profile", "Your rounds, your handle and your data."],
		privacy: ["Privacy", "How Apertus Party handles your data, under Swiss law."],
		terms: ["Terms", "The rules of play for Apertus Party."],
		party: ["Join the party", "Join a game of Apertus Party with your friends."],
		notFound: ["Page not found", "This page got lost. Back to the party."],
		profile: (h) => [`@${h} on Apertus Party`, `What @${h} found out about the Swiss LLM Apertus, round by round.`],
		result: (game, place, of, beat, name) => [
			`${name ? `${name}: ` : ""}#${place} of ${of} in ${game}`,
			beat ? "Beat the AI on Apertus Party. Think you can too?" : "The AI won this time on Apertus Party. Want a rematch?",
		],
	},
	fr: {
		home: [
			"Apertus Party : piège l'IA, trompe l'IA",
			"Des jeux de soirée où l'un des joueurs est une IA. Démasquez-la et cartographiez ce qu'elle ignore de la Suisse.",
		],
		atlas: [
			"L'Atlas : Apertus connaît-il bien la Suisse ?",
			"Chaque partie enrichit une carte ouverte et vivante de ce que le LLM suisse Apertus sait, canton par canton.",
		],
		daily: ["Énigme du jour", "Une énigme par jour, la même pour tout le monde. Saurez-vous voir où Apertus s'est trompé ? Une minute."],
		me: ["Mon profil", "Vos parties, votre pseudo et vos données."],
		privacy: ["Confidentialité", "Comment Apertus Party traite vos données, selon le droit suisse."],
		terms: ["Conditions", "Les règles du jeu d'Apertus Party."],
		party: ["Rejoindre la partie", "Rejoignez une partie d'Apertus Party avec vos amis."],
		notFound: ["Page introuvable", "Cette page s'est perdue. Retour à la fête."],
		profile: (h) => [`@${h} sur Apertus Party`, `Ce que @${h} a découvert sur le LLM suisse Apertus, partie après partie.`],
		result: (game, place, of, beat, name) => [
			`${name ? `${name} : ` : ""}#${place} sur ${of} à ${game}`,
			beat ? "A battu l'IA sur Apertus Party. Et vous ?" : "L'IA a gagné cette fois sur Apertus Party. Revanche ?",
		],
	},
	de: {
		home: [
			"Apertus Party: Erwische die KI, täusche die KI",
			"Partyspiele, bei denen eine Mitspielerin eine KI ist. Entlarve sie und kartiere, was sie über die Schweiz nicht weiss.",
		],
		atlas: [
			"Der Atlas: Wie gut kennt Apertus die Schweiz?",
			"Jede gespielte Runde erweitert eine offene Live-Karte dessen, was das Schweizer LLM Apertus weiss, Kanton für Kanton.",
		],
		daily: ["Tagesrätsel", "Ein Rätsel pro Tag, für alle dasselbe. Siehst du, wo Apertus danebenlag? Dauert eine Minute."],
		me: ["Mein Profil", "Deine Runden, dein Name und deine Daten."],
		privacy: ["Datenschutz", "Wie Apertus Party mit deinen Daten umgeht, nach Schweizer Recht."],
		terms: ["Bedingungen", "Die Spielregeln von Apertus Party."],
		party: ["Der Party beitreten", "Tritt mit deinen Freunden einer Runde Apertus Party bei."],
		notFound: ["Seite nicht gefunden", "Diese Seite hat sich verlaufen. Zurück zur Party."],
		profile: (h) => [`@${h} auf Apertus Party`, `Was @${h} über das Schweizer LLM Apertus herausgefunden hat, Runde für Runde.`],
		result: (game, place, of, beat, name) => [
			`${name ? `${name}: ` : ""}Platz ${place} von ${of} bei ${game}`,
			beat ? "Hat die KI auf Apertus Party geschlagen. Schaffst du das auch?" : "Diesmal hat die KI auf Apertus Party gewonnen. Revanche?",
		],
	},
	it: {
		home: [
			"Apertus Party: scova l'IA, inganna l'IA",
			"Giochi in compagnia in cui uno dei giocatori è un'IA. Scovala e mappa ciò che non sa della Svizzera.",
		],
		atlas: [
			"L'Atlante: quanto conosce la Svizzera Apertus?",
			"Ogni partita arricchisce una mappa aperta e dal vivo di ciò che l'LLM svizzero Apertus sa, cantone per cantone.",
		],
		daily: ["Enigma del giorno", "Un enigma al giorno, uguale per tutti. Sai vedere dove Apertus ha sbagliato? Ci vuole un minuto."],
		me: ["Il mio profilo", "Le tue partite, il tuo nome e i tuoi dati."],
		privacy: ["Privacy", "Come Apertus Party tratta i tuoi dati, secondo il diritto svizzero."],
		terms: ["Condizioni", "Le regole di gioco di Apertus Party."],
		party: ["Unisciti alla festa", "Unisciti a una partita di Apertus Party con i tuoi amici."],
		notFound: ["Pagina non trovata", "Questa pagina si è persa. Torna alla festa."],
		profile: (h) => [`@${h} su Apertus Party`, `Cosa ha scoperto @${h} sull'LLM svizzero Apertus, partita dopo partita.`],
		result: (game, place, of, beat, name) => [
			`${name ? `${name}: ` : ""}${place}° su ${of} a ${game}`,
			beat ? "Ha battuto l'IA su Apertus Party. E tu?" : "Stavolta ha vinto l'IA su Apertus Party. Rivincita?",
		],
	},
};

const lang = (locale: Locale) => (locale === "en" ? "" : `?l=${locale}`);

/** Title, description and social card for a path. Unknown paths are the 404 page. */
export function pageMeta(pathname: string, locale: Locale): PageMeta {
	const c = COPY[locale];
	const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
	const make = (copy: [string, string], p: string, image: string, noindex = false): PageMeta => ({
		title: copy[0].includes(SITE_NAME) ? copy[0] : `${copy[0]} | ${SITE_NAME}`,
		description: copy[1],
		path: p,
		noindex,
		image,
	});
	const site = `/og/site.png${lang(locale)}`;
	switch (path) {
		case "/":
			return make(c.home, "/", site);
		case "/atlas":
			return make(c.atlas, "/atlas", `/og/atlas.png${lang(locale)}`);
		case "/daily":
			return make(c.daily, "/daily", site);
		case "/me":
			return make(c.me, "/me", site, true);
		case "/privacy":
			return make(c.privacy, "/privacy", site);
		case "/terms":
			return make(c.terms, "/terms", site);
	}
	const handle = path.match(/^\/u\/([a-z0-9_]{3,20})$/i)?.[1]?.toLowerCase();
	if (handle) return make(c.profile(handle), `/u/${handle}`, `/og/u/${handle}.png${lang(locale)}`);
	if (path.startsWith("/p/")) return make(c.party, path, site, true);
	const shared = path.startsWith("/r/") ? decodeResult(path.slice(3)) : null;
	if (shared) {
		const [title, description] = COPY[shared.locale].result(
			pick(GAMES[shared.game].name, shared.locale),
			shared.place,
			shared.of,
			shared.beat,
			shared.name,
		);
		return { title: `${title} | ${SITE_NAME}`, description, path, noindex: true, image: `/og/r/${path.slice(3)}.png` };
	}
	return make(c.notFound, path, site, true);
}

/** Pages worth listing in the sitemap. */
export const STATIC_PAGES = ["/", "/atlas", "/daily", "/privacy", "/terms"] as const;

export interface MetaTag {
	/** `name`, `property` or `rel` attribute, whichever identifies the tag. */
	key: "name" | "property" | "rel";
	id: string;
	/** `content` for meta tags, `href` for links. */
	value: string;
}

const OG_LOCALE: Record<Locale, string> = { en: "en_US", fr: "fr_CH", de: "de_CH", it: "it_CH" };

/** Every head tag a page needs, as data, so the Worker and the client write the same ones. */
export function metaTags(meta: PageMeta, origin: string, locale: Locale): MetaTag[] {
	const url = origin + (meta.path === "/" ? "/" : meta.path);
	const image = origin + meta.image;
	const m = (key: "name" | "property", id: string, value: string): MetaTag => ({ key, id, value });
	return [
		m("name", "description", meta.description),
		m("name", "robots", meta.noindex ? "noindex, nofollow" : "index, follow"),
		{ key: "rel", id: "canonical", value: url },
		m("property", "og:type", "website"),
		m("property", "og:site_name", SITE_NAME),
		m("property", "og:locale", OG_LOCALE[locale]),
		m("property", "og:title", meta.title),
		m("property", "og:description", meta.description),
		m("property", "og:url", url),
		m("property", "og:image", image),
		m("property", "og:image:type", "image/png"),
		m("property", "og:image:width", "1200"),
		m("property", "og:image:height", "630"),
		m("property", "og:image:alt", meta.title),
		m("name", "twitter:card", "summary_large_image"),
		m("name", "twitter:title", meta.title),
		m("name", "twitter:description", meta.description),
		m("name", "twitter:image", image),
	];
}
