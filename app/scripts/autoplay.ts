/** What a headless player does on each game view. Shared by the bot script and the game smoke test. */
import type { CantonCode } from "../src/shared/cantons";
import type { GameId } from "../src/shared/games";

export const BOT_CANTONS: CantonCode[] = ["VD", "ZH", "TI", "BE", "GE", "LU", "VS", "GR", "BS", "FR"];

const LINES = [
	"chuis en retard de 10 min, commande-moi une bière stp",
	"bin grad no im zug, bstell mer es bier",
	"arrivo tra dieci minuti, ordinami una birra",
	"sorry 10min late, grab me a drink pls",
	"ça joue, j'arrive tout de suite",
	"hoi zäme, bin glii dä",
];

/** Short fill-in answers, so some bots agree with each other. */
const WORDS = ["slow", "punctual", "rich", "fondue", "polite", "slow", "cheese"];

type View = Record<string, unknown> & { phase: string };

/** The action `me` takes on `view`, or null when it is not their move. */
export function botMove(game: GameId, view: View, me: string, random: () => number): unknown {
	const pick = <T>(items: T[]): T => items[Math.floor(random() * items.length)] as T;
	const open = (options: unknown) => ((options as { key: string }[] | undefined) ?? []).filter((o) => o.key !== view.own);
	switch (view.phase) {
		case "write": {
			const writers = (view.writers as string[] | undefined) ?? (typeof view.subject === "string" ? [view.subject] : [me]);
			return writers.includes(me) && !view.mine ? { type: "write", text: pick(game === "cliche" ? WORDS : LINES) } : null;
		}
		case "match": {
			const options = open(view.options);
			return view.author !== me && options.length && view.mine === null ? { type: "match", option: pick(options).key } : null;
		}
		case "guess": {
			if (view.subject === me || view.mine !== null) return null;
			// A guess among lettered options (a painting), or a canton on the map.
			return view.options ? { type: "guess", option: pick(open(view.options)).key } : { type: "guess", canton: pick(BOT_CANTONS) };
		}
		case "vote": {
			const options = open(view.options);
			return options.length && view.mine === null ? { type: "vote", option: pick(options).key } : null;
		}
		case "verdict":
			return view.mine === null ? { type: "verdict", verdict: pick(["ok", "wrong", "unsure"]) } : null;
		default:
			return null;
	}
}
