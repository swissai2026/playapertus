/**
 * Swiss cantons with official languages, 2025 resident population
 * (BFS STATPOP, px-x-0102010000_101) and area-weighted centroids
 * computed from the swisstopo generalized boundaries (swiss-maps 2026).
 */

import type { LocalizedText } from "./locale";

export type Language = "de" | "fr" | "it" | "rm";

export type CantonCode =
	| "ZH"
	| "BE"
	| "LU"
	| "UR"
	| "SZ"
	| "OW"
	| "NW"
	| "GL"
	| "ZG"
	| "FR"
	| "SO"
	| "BS"
	| "BL"
	| "SH"
	| "AR"
	| "AI"
	| "SG"
	| "GR"
	| "AG"
	| "TG"
	| "TI"
	| "VD"
	| "VS"
	| "NE"
	| "GE"
	| "JU";

export interface Canton {
	/** BFS canton number, also the feature id in the TopoJSON. */
	bfs: number;
	code: CantonCode;
	/** Name in each UI language. */
	name: LocalizedText;
	/** Main town, used to give Apertus a concrete place. */
	town: string;
	languages: Language[];
	population: number;
	swiss: number;
	foreign: number;
	/** [longitude, latitude] */
	centroid: [number, number];
}

export const CANTONS: readonly Canton[] = [
	{
		bfs: 1,
		code: "ZH",
		name: { en: "Zurich", fr: "Zurich", de: "Zürich", it: "Zurigo" },
		town: "Zürich",
		languages: ["de"],
		population: 1632918,
		swiss: 1156310,
		foreign: 476608,
		centroid: [8.656, 47.414],
	},
	{
		bfs: 2,
		code: "BE",
		name: { en: "Bern", fr: "Berne", de: "Bern", it: "Berna" },
		town: "Bern",
		languages: ["de", "fr"],
		population: 1076127,
		swiss: 876004,
		foreign: 200123,
		centroid: [7.626, 46.822],
	},
	{
		bfs: 3,
		code: "LU",
		name: { en: "Lucerne", fr: "Lucerne", de: "Luzern", it: "Lucerna" },
		town: "Luzern",
		languages: ["de"],
		population: 441500,
		swiss: 344704,
		foreign: 96796,
		centroid: [8.111, 47.069],
	},
	{
		bfs: 4,
		code: "UR",
		name: { en: "Uri", fr: "Uri", de: "Uri", it: "Uri" },
		town: "Altdorf",
		languages: ["de"],
		population: 38581,
		swiss: 32483,
		foreign: 6098,
		centroid: [8.63, 46.773],
	},
	{
		bfs: 5,
		code: "SZ",
		name: { en: "Schwyz", fr: "Schwytz", de: "Schwyz", it: "Svitto" },
		town: "Schwyz",
		languages: ["de"],
		population: 170072,
		swiss: 128725,
		foreign: 41347,
		centroid: [8.758, 47.063],
	},
	{
		bfs: 6,
		code: "OW",
		name: { en: "Obwalden", fr: "Obwald", de: "Obwalden", it: "Obvaldo" },
		town: "Sarnen",
		languages: ["de"],
		population: 39879,
		swiss: 32930,
		foreign: 6949,
		centroid: [8.244, 46.854],
	},
	{
		bfs: 7,
		code: "NW",
		name: { en: "Nidwalden", fr: "Nidwald", de: "Nidwalden", it: "Nidvaldo" },
		town: "Stans",
		languages: ["de"],
		population: 45664,
		swiss: 37385,
		foreign: 8279,
		centroid: [8.406, 46.928],
	},
	{
		bfs: 8,
		code: "GL",
		name: { en: "Glarus", fr: "Glaris", de: "Glarus", it: "Glarona" },
		town: "Glarus",
		languages: ["de"],
		population: 42451,
		swiss: 31042,
		foreign: 11409,
		centroid: [9.067, 46.982],
	},
	{
		bfs: 9,
		code: "ZG",
		name: { en: "Zug", fr: "Zoug", de: "Zug", it: "Zugo" },
		town: "Zug",
		languages: ["de"],
		population: 135018,
		swiss: 93671,
		foreign: 41347,
		centroid: [8.538, 47.159],
	},
	{
		bfs: 10,
		code: "FR",
		name: { en: "Fribourg", fr: "Fribourg", de: "Freiburg", it: "Friburgo" },
		town: "Fribourg",
		languages: ["fr", "de"],
		population: 350918,
		swiss: 260333,
		foreign: 90585,
		centroid: [7.075, 46.72],
	},
	{
		bfs: 11,
		code: "SO",
		name: { en: "Solothurn", fr: "Soleure", de: "Solothurn", it: "Soletta" },
		town: "Solothurn",
		languages: ["de"],
		population: 291583,
		swiss: 216165,
		foreign: 75418,
		centroid: [7.641, 47.306],
	},
	{
		bfs: 12,
		code: "BS",
		name: { en: "Basel-Stadt", fr: "Bâle-Ville", de: "Basel-Stadt", it: "Basilea Città" },
		town: "Basel",
		languages: ["de"],
		population: 204157,
		swiss: 124136,
		foreign: 80021,
		centroid: [7.616, 47.566],
	},
	{
		bfs: 13,
		code: "BL",
		name: { en: "Basel-Landschaft", fr: "Bâle-Campagne", de: "Basel-Landschaft", it: "Basilea Campagna" },
		town: "Liestal",
		languages: ["de"],
		population: 303872,
		swiss: 225257,
		foreign: 78615,
		centroid: [7.704, 47.453],
	},
	{
		bfs: 14,
		code: "SH",
		name: { en: "Schaffhausen", fr: "Schaffhouse", de: "Schaffhausen", it: "Sciaffusa" },
		town: "Schaffhausen",
		languages: ["de"],
		population: 90087,
		swiss: 63557,
		foreign: 26530,
		centroid: [8.593, 47.715],
	},
	{
		bfs: 15,
		code: "AR",
		name: { en: "Appenzell Ausserrhoden", fr: "Appenzell Rhodes-Extérieures", de: "Appenzell Ausserrhoden", it: "Appenzello Esterno" },
		town: "Herisau",
		languages: ["de"],
		population: 57221,
		swiss: 46788,
		foreign: 10433,
		centroid: [9.37, 47.368],
	},
	{
		bfs: 16,
		code: "AI",
		name: { en: "Appenzell Innerrhoden", fr: "Appenzell Rhodes-Intérieures", de: "Appenzell Innerrhoden", it: "Appenzello Interno" },
		town: "Appenzell",
		languages: ["de"],
		population: 16890,
		swiss: 14695,
		foreign: 2195,
		centroid: [9.418, 47.319],
	},
	{
		bfs: 17,
		code: "SG",
		name: { en: "St. Gallen", fr: "Saint-Gall", de: "St. Gallen", it: "San Gallo" },
		town: "St. Gallen",
		languages: ["de"],
		population: 544040,
		swiss: 396093,
		foreign: 147947,
		centroid: [9.276, 47.235],
	},
	{
		bfs: 18,
		code: "GR",
		name: { en: "Graubünden", fr: "Grisons", de: "Graubünden", it: "Grigioni" },
		town: "Chur",
		languages: ["de", "rm", "it"],
		population: 207400,
		swiss: 163341,
		foreign: 44059,
		centroid: [9.63, 46.657],
	},
	{
		bfs: 19,
		code: "AG",
		name: { en: "Aargau", fr: "Argovie", de: "Aargau", it: "Argovia" },
		town: "Aarau",
		languages: ["de"],
		population: 743768,
		swiss: 534484,
		foreign: 209284,
		centroid: [8.158, 47.411],
	},
	{
		bfs: 20,
		code: "TG",
		name: { en: "Thurgau", fr: "Thurgovie", de: "Thurgau", it: "Turgovia" },
		town: "Frauenfeld",
		languages: ["de"],
		population: 302806,
		swiss: 218347,
		foreign: 84459,
		centroid: [9.093, 47.57],
	},
	{
		bfs: 21,
		code: "TI",
		name: { en: "Ticino", fr: "Tessin", de: "Tessin", it: "Ticino" },
		town: "Lugano",
		languages: ["it"],
		population: 359783,
		swiss: 252583,
		foreign: 107200,
		centroid: [8.81, 46.297],
	},
	{
		bfs: 22,
		code: "VD",
		name: { en: "Vaud", fr: "Vaud", de: "Waadt", it: "Vaud" },
		town: "Lausanne",
		languages: ["fr"],
		population: 863650,
		swiss: 567831,
		foreign: 295819,
		centroid: [6.658, 46.571],
	},
	{
		bfs: 23,
		code: "VS",
		name: { en: "Valais", fr: "Valais", de: "Wallis", it: "Vallese" },
		town: "Sion",
		languages: ["fr", "de"],
		population: 376113,
		swiss: 276443,
		foreign: 99670,
		centroid: [7.607, 46.211],
	},
	{
		bfs: 24,
		code: "NE",
		name: { en: "Neuchâtel", fr: "Neuchâtel", de: "Neuenburg", it: "Neuchâtel" },
		town: "Neuchâtel",
		languages: ["fr"],
		population: 180365,
		swiss: 131089,
		foreign: 49276,
		centroid: [6.781, 46.997],
	},
	{
		bfs: 25,
		code: "GE",
		name: { en: "Geneva", fr: "Genève", de: "Genf", it: "Ginevra" },
		town: "Genève",
		languages: ["fr"],
		population: 537084,
		swiss: 311817,
		foreign: 225267,
		centroid: [6.134, 46.222],
	},
	{
		bfs: 26,
		code: "JU",
		name: { en: "Jura", fr: "Jura", de: "Jura", it: "Giura" },
		town: "Delémont",
		languages: ["fr"],
		population: 75178,
		swiss: 62795,
		foreign: 12383,
		centroid: [7.162, 47.35],
	},
];

export const CANTON_CODES = CANTONS.map((c) => c.code) as CantonCode[];

const byCode = new Map(CANTONS.map((c) => [c.code, c]));
const byBfs = new Map(CANTONS.map((c) => [c.bfs, c]));

export function canton(code: CantonCode): Canton {
	const c = byCode.get(code);
	if (!c) throw new Error(`unknown canton ${code}`);
	return c;
}

export function cantonByBfs(bfs: number): Canton | undefined {
	return byBfs.get(bfs);
}

export function isCantonCode(value: unknown): value is CantonCode {
	return typeof value === "string" && byCode.has(value as CantonCode);
}

/** Great-circle distance in km between two cantons' centroids. */
export function distanceKm(a: CantonCode, b: CantonCode): number {
	const [lon1, lat1] = canton(a).centroid;
	const [lon2, lat2] = canton(b).centroid;
	const rad = Math.PI / 180;
	const dLat = (lat2 - lat1) * rad;
	const dLon = (lon2 - lon1) * rad;
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.sqrt(h));
}
