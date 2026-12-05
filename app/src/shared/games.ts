import type { LocalizedText } from "./locale";

export const GAME_IDS = ["impostor", "bluff", "wherefrom", "cliche", "telephone", "tour", "painter"] as const;
export type GameId = (typeof GAME_IDS)[number];

export interface GameMeta {
	id: GameId;
	name: LocalizedText;
	tagline: LocalizedText;
	minPlayers: number;
	/** Most players the game plays well with; absent when there is no limit. */
	maxPlayers?: number;
	/** Rounds in one game. */
	rounds: number;
	/** Rough length, for the game picker. */
	minutes: number;
}

export const GAMES: Record<GameId, GameMeta> = {
	impostor: {
		id: "impostor",
		name: { en: "Not From Here", fr: "Pas d'ici", de: "Nicht von hier", it: "Non di qui" },
		tagline: {
			en: "Everyone texts the way they really do. One of you is Apertus. Find it.",
			fr: "Tout le monde écrit comme d'habitude. L'un de vous est Apertus. Trouvez-le.",
			de: "Alle schreiben, wie sie wirklich schreiben. Einer von euch ist Apertus. Findet ihn.",
			it: "Tutti scrivono come fanno davvero. Uno di voi è Apertus. Trovatelo.",
		},
		minPlayers: 2,
		rounds: 4,
		minutes: 8,
	},
	bluff: {
		id: "bluff",
		name: { en: "Bluff", fr: "Bluff", de: "Bluff", it: "Bluff" },
		tagline: {
			en: "A real local word. Invent fake meanings. Apertus guesses for real.",
			fr: "Un vrai mot d'ici. Inventez de faux sens. Apertus devine pour de vrai.",
			de: "Ein echtes Mundartwort. Erfindet falsche Bedeutungen. Apertus rät ehrlich.",
			it: "Una vera parola locale. Inventate significati falsi. Apertus indovina sul serio.",
		},
		minPlayers: 2,
		rounds: 4,
		minutes: 8,
	},
	wherefrom: {
		id: "wherefrom",
		name: {
			en: "Where Are You From?",
			fr: "T'es d'où ?",
			de: "Woher kommst du?",
			it: "Di dove sei?",
		},
		tagline: {
			en: "Write a line your way. Apertus and your friends guess your canton.",
			fr: "Écris une phrase à ta façon. Apertus et tes amis devinent ton canton.",
			de: "Schreib einen Satz auf deine Art. Apertus und deine Freunde raten deinen Kanton.",
			it: "Scrivi una frase a modo tuo. Apertus e i tuoi amici indovinano il tuo cantone.",
		},
		minPlayers: 1,
		rounds: 3,
		minutes: 6,
	},
	cliche: {
		id: "cliche",
		name: { en: "Cliché", fr: "Cliché", de: "Klischee", it: "Cliché" },
		tagline: {
			en: "Fill the blank. Then see what Apertus thinks everyone says.",
			fr: "Complète la phrase. Puis découvre ce qu'Apertus croit que tout le monde dit.",
			de: "Füll die Lücke. Dann sieh, was Apertus glaubt, dass alle sagen.",
			it: "Completa la frase. Poi scopri cosa crede Apertus che dicano tutti.",
		},
		minPlayers: 1,
		rounds: 4,
		minutes: 6,
	},
	telephone: {
		id: "telephone",
		name: {
			en: "Lost in Translation",
			fr: "Perdu en traduction",
			de: "Verloren in der Übersetzung",
			it: "Perso nella traduzione",
		},
		tagline: {
			en: "Your sentence travels through the Swiss languages. Can you still recognise it?",
			fr: "Ta phrase voyage à travers les langues suisses. La reconnais-tu encore ?",
			de: "Dein Satz reist durch die Schweizer Sprachen. Erkennst du ihn noch?",
			it: "La tua frase viaggia attraverso le lingue svizzere. La riconosci ancora?",
		},
		minPlayers: 2,
		/** At most; one round per sentence that arrives. */
		rounds: 4,
		minutes: 7,
	},
	tour: {
		id: "tour",
		name: { en: "Sounds Right?", fr: "Ça sonne juste ?", de: "Stimmt das?", it: "Suona giusto?" },
		tagline: {
			en: "Apertus explains something Swiss. Does it sound right? Some cards are traps.",
			fr: "Apertus explique un truc bien suisse. Ça sonne juste ? Certaines cartes sont des pièges.",
			de: "Apertus erklärt etwas typisch Schweizerisches. Stimmt das? Manche Karten sind Fallen.",
			it: "Apertus spiega qualcosa di svizzero. Suona giusto? Alcune carte sono trappole.",
		},
		minPlayers: 2,
		maxPlayers: 12,
		rounds: 6,
		minutes: 7,
	},
	painter: {
		id: "painter",
		name: { en: "Data Museum", fr: "Le musée des données", de: "Das Datenmuseum", it: "Il museo dei dati" },
		tagline: {
			en: "A masterpiece rebuilt from its pixels. Name it before it appears. Apertus only gets the numbers.",
			fr: "Un chef-d'œuvre reconstruit à partir de ses pixels. Nommez-le avant qu'il apparaisse. Apertus n'a que les chiffres.",
			de: "Ein Meisterwerk, aus seinen Pixeln neu gebaut. Erkennt es, bevor es erscheint. Apertus hat nur die Zahlen.",
			it: "Un capolavoro ricostruito dai suoi pixel. Riconoscetelo prima che appaia. Apertus ha solo i numeri.",
		},
		minPlayers: 1,
		rounds: 4,
		minutes: 5,
	},
};

export function isGameId(value: unknown): value is GameId {
	return typeof value === "string" && (GAME_IDS as readonly string[]).includes(value);
}
