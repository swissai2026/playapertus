import type { Measures } from "../../shared/games/painter";
import type { RoundLevel } from "../../shared/levels";
import type { LocalizedText } from "../../shared/locale";

/**
 * Paintings with a Swiss story, from public-domain reproductions on Wikimedia
 * Commons, resized to 900 pixels on the long side. `measures` are counted from
 * the pixels of each image and are all that Apertus gets to see.
 */
export interface Work {
	id: string;
	/** Numbered, not named: players see the path before they answer. */
	image: string;
	title: LocalizedText;
	artist: string;
	year: string;
	museum: string;
	/** How hard the painting is to name: easy ones are famous, hard ones are known mostly in Switzerland. */
	level: RoundLevel;
	measures: Measures;
	fact: LocalizedText;
	/** Commons file page, for credit. */
	source: string;
}

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${file}`;

export const WORKS: Work[] = [
	{
		id: "night",
		image: "/art/w1.jpg",
		title: { en: "Night", fr: "La Nuit", de: "Die Nacht", it: "La notte" },
		artist: "Ferdinand Hodler",
		year: "1889-90",
		museum: "Kunstmuseum Bern",
		level: "hard",
		measures: {
			palette: [
				["gray", 47],
				["orange", 24],
				["blue", 10],
				["brown", 8],
				["black", 8],
			],
			brightness: 42,
			ratio: 2.58,
		},
		fact: {
			en: "In 1891 this painting was removed from an exhibition in Geneva as indecent. Hodler then showed it in Paris, where it was praised.",
			fr: "En 1891, ce tableau fut retiré d'une exposition à Genève, jugé indécent. Hodler l'exposa ensuite à Paris, avec succès.",
			de: "1891 wurde das Bild in Genf als anstössig aus einer Ausstellung entfernt. Danach zeigte Hodler es mit Erfolg in Paris.",
			it: "Nel 1891 il quadro fu tolto da una mostra a Ginevra perché ritenuto indecente. Hodler lo espose poi a Parigi con successo.",
		},
		source: commons("Ferdinand_Hodler_-_Die_Nacht_(1889-90).jpg"),
	},
	{
		id: "senecio",
		image: "/art/w2.jpg",
		title: { en: "Senecio", fr: "Senecio", de: "Senecio", it: "Senecio" },
		artist: "Paul Klee",
		year: "1922",
		museum: "Kunstmuseum Basel",
		level: "easy",
		measures: {
			palette: [
				["orange", 80],
				["pink", 9],
				["red", 4],
				["white", 3],
				["gray", 2],
			],
			brightness: 60,
			ratio: 0.92,
		},
		fact: {
			en: "Klee built this face from simple shapes: a circle, squares and triangles.",
			fr: "Klee a construit ce visage avec des formes simples : un cercle, des carrés et des triangles.",
			de: "Klee baute dieses Gesicht aus einfachen Formen: Kreis, Quadrate und Dreiecke.",
			it: "Klee ha costruito questo volto con forme semplici: un cerchio, quadrati e triangoli.",
		},
		source: commons("Paul_Klee,_1922,_Senecio,_oil_on_gauze,_40.3_%C3%97_37.4_cm,_Kunstmuseum_Basel.jpg"),
	},
	{
		id: "parnassum",
		image: "/art/w3.jpg",
		title: { en: "Ad Parnassum", fr: "Ad Parnassum", de: "Ad Parnassum", it: "Ad Parnassum" },
		artist: "Paul Klee",
		year: "1932",
		museum: "Kunstmuseum Bern",
		level: "hard",
		measures: {
			palette: [
				["gray", 78],
				["brown", 9],
				["blue", 6],
				["orange", 3],
				["red", 3],
			],
			brightness: 41,
			ratio: 1.23,
		},
		fact: {
			en: "Klee covered this picture in small dabs of colour, like a mosaic: an image made of many tiny units, much like pixels.",
			fr: "Klee a couvert ce tableau de petites touches de couleur, comme une mosaïque : une image faite d'unités minuscules, un peu comme des pixels.",
			de: "Klee bedeckte das Bild mit kleinen Farbtupfern wie ein Mosaik: ein Bild aus vielen winzigen Einheiten, fast wie Pixel.",
			it: "Klee ha coperto il quadro di piccoli tocchi di colore, come un mosaico: un'immagine fatta di tante unità, un po' come pixel.",
		},
		source: commons("Ad_Parnassum,_Paul_Klee_(1932,_274).jpg"),
	},
	{
		id: "island",
		image: "/art/w4.jpg",
		title: { en: "Isle of the Dead", fr: "L'Île des morts", de: "Die Toteninsel", it: "L'isola dei morti" },
		artist: "Arnold Böcklin",
		year: "1880",
		museum: "Kunstmuseum Basel",
		level: "easy",
		measures: {
			palette: [
				["black", 59],
				["gray", 22],
				["brown", 16],
				["blue", 2],
				["orange", 1],
			],
			brightness: 18,
			ratio: 1.4,
		},
		fact: {
			en: "Böcklin, born in Basel, painted several versions of this scene. This is the first one.",
			fr: "Böcklin, né à Bâle, a peint plusieurs versions de cette scène. Voici la première.",
			de: "Der in Basel geborene Böcklin malte mehrere Fassungen dieser Szene. Dies ist die erste.",
			it: "Böcklin, nato a Basilea, dipinse diverse versioni di questa scena. Questa è la prima.",
		},
		source: commons("B%C3%B6cklin_-_Die_Toteninsel_(Erste_Fassung),_GKS588,_Kunstmuseum_Basel.jpg"),
	},
	{
		id: "midday",
		image: "/art/w5.jpg",
		title: { en: "Midday in the Alps", fr: "Midi dans les Alpes", de: "Mittag in den Alpen", it: "Mezzogiorno sulle Alpi" },
		artist: "Giovanni Segantini",
		year: "1891",
		museum: "Segantini Museum, St. Moritz",
		level: "medium",
		measures: {
			palette: [
				["blue", 39],
				["yellow", 26],
				["gray", 16],
				["olive", 13],
				["orange", 3],
			],
			brightness: 49,
			ratio: 0.92,
		},
		fact: {
			en: "Segantini, an Italian painter who settled in the Swiss mountains, built up the light with fine strokes of separate colours.",
			fr: "Segantini, peintre italien établi dans les montagnes suisses, construisait la lumière avec de fins traits de couleurs séparées.",
			de: "Der italienische Maler Segantini lebte in den Schweizer Bergen und baute das Licht aus feinen Strichen einzelner Farben auf.",
			it: "Segantini, pittore italiano stabilitosi tra le montagne svizzere, costruiva la luce con sottili tratti di colori separati.",
		},
		source: commons("Segantini_-_Midday_in_the_Alps,_1891.jpg"),
	},
	{
		id: "nightmare",
		image: "/art/w6.jpg",
		title: { en: "The Nightmare", fr: "Le Cauchemar", de: "Der Nachtmahr", it: "L'incubo" },
		artist: "Johann Heinrich Füssli",
		year: "1790-91",
		museum: "Goethe-Haus, Frankfurt",
		level: "easy",
		measures: {
			palette: [
				["black", 54],
				["brown", 15],
				["gray", 11],
				["yellow", 7],
				["red", 6],
			],
			brightness: 26,
			ratio: 0.8,
		},
		fact: {
			en: "Füssli was born in Zurich and made his career in London, where he was known as Henry Fuseli.",
			fr: "Füssli, né à Zurich, a fait carrière à Londres, où on l'appelait Henry Fuseli.",
			de: "Füssli wurde in Zürich geboren und machte in London Karriere, wo er Henry Fuseli hiess.",
			it: "Füssli nacque a Zurigo e fece carriera a Londra, dove era noto come Henry Fuseli.",
		},
		source: commons("The_Nightmare_(1790-1791)_-_Johann_Heinrich_F%C3%BCssli.jpg"),
	},
	{
		id: "ball",
		image: "/art/w7.jpg",
		title: { en: "The Ball", fr: "Le Ballon", de: "Der Ball", it: "Il pallone" },
		artist: "Félix Vallotton",
		year: "1899",
		museum: "Musée d'Orsay, Paris",
		level: "medium",
		measures: {
			palette: [
				["gray", 56],
				["orange", 17],
				["yellow", 8],
				["blue", 7],
				["green", 7],
			],
			brightness: 38,
			ratio: 1.28,
		},
		fact: {
			en: "Vallotton was born in Lausanne. Here he looks down on a child chasing a ball, a bold viewpoint for 1899.",
			fr: "Vallotton est né à Lausanne. Il regarde d'en haut un enfant courant après un ballon, un point de vue audacieux en 1899.",
			de: "Vallotton wurde in Lausanne geboren. Er blickt von oben auf ein Kind, das einem Ball nachläuft, kühn für 1899.",
			it: "Vallotton nacque a Losanna. Guarda dall'alto un bambino che insegue una palla, un punto di vista audace per il 1899.",
		},
		source: commons("F%C3%A9lix_Vallotton_-_The_Ball_-_Google_Art_Project.jpg"),
	},
];
