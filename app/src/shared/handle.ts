/** Public handles: `@leo`. 3-20 characters, lower case letters, digits and underscores. */
export const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/;

/** How long a given-up handle stays reserved for its old owner, so old links never land on someone else. */
export const HANDLE_HOLD_MS = 30 * 24 * 3600 * 1000;

/** Words a handle may not be: our own names, routes, and roles people could mistake for staff. */
const RESERVED = new Set([
	"admin",
	"administrator",
	"apertus",
	"api",
	"bot",
	"findings",
	"help",
	"me",
	"mod",
	"moderator",
	"null",
	"official",
	"party",
	"publicai",
	"root",
	"staff",
	"support",
	"swissai",
	"system",
	"undefined",
	"user",
]);

/** A short list of insults in the four languages, matched anywhere in the handle. */
const BLOCKED = [
	"arsch",
	"bitch",
	"cazzo",
	"connard",
	"cunt",
	"fick",
	"fuck",
	"hitler",
	"merde",
	"nazi",
	"nigg",
	"puttana",
	"pute",
	"schlampe",
	"shit",
	"stronz",
	"wichs",
];

export type HandleProblem = "format" | "reserved" | "blocked";

export function normalizeHandle(raw: string): string {
	return raw.trim().replace(/^@/, "").toLowerCase();
}

/** Why a handle cannot be used, or null when it is fine (uniqueness is checked by the server). */
export function handleProblem(handle: string): HandleProblem | null {
	if (!HANDLE_PATTERN.test(handle)) return "format";
	if (RESERVED.has(handle)) return "reserved";
	if (BLOCKED.some((word) => handle.includes(word))) return "blocked";
	return null;
}
