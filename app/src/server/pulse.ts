import { Server } from "partyserver";
import type { DataStats } from "../shared/api";
import type { Evidence } from "../shared/evidence";
import { isModel } from "../shared/models";
import { dataStats, realRounds } from "./db/queries";

/** How long an aggregate is kept. D1 is read at most once per this window and filter, however busy the site. */
const MAX_AGE_MS = 60_000;

interface Cached<T> {
	at: number;
	value: Promise<T>;
}

/**
 * The data page's single source: fans out new evidence to everyone watching live, and serves the
 * aggregates from memory, at most a minute old. Reads grow with time, never with players or viewers.
 */
export class Pulse extends Server<Env> {
	static override options = { hibernate: true };

	/** Aggregates per model ("" for every model) and source filter. */
	#stats = new Map<string, Cached<DataStats>>();
	#rounds: Cached<number> | null = null;

	announce(evidence: Evidence) {
		const { answers: _answers, contributions, ...rest } = evidence;
		this.broadcast(JSON.stringify({ t: "evidence", evidence: { ...rest, players: contributions.length } }));
	}

	stats(filter: string | null, played: boolean): Promise<DataStats> {
		// Only known models make their own entry; anything else is the page for every model.
		const model = isModel(filter) ? filter : null;
		const key = `${model ?? ""}|${played}`;
		const kept = this.#stats.get(key);
		if (fresh(kept)) return kept.value;
		const entry = cache(
			() => dataStats(this.env.DB, model, played),
			() => this.#stats.delete(key),
		);
		this.#stats.set(key, entry);
		return entry.value;
	}

	rounds(): Promise<number> {
		if (fresh(this.#rounds)) return this.#rounds.value;
		this.#rounds = cache(
			() => realRounds(this.env.DB),
			() => {
				this.#rounds = null;
			},
		);
		return this.#rounds.value;
	}
}

const fresh = <T>(entry: Cached<T> | null | undefined): entry is Cached<T> => !!entry && Date.now() - entry.at < MAX_AGE_MS;

/** Starts a read and keeps its promise; a failed read is dropped, so the next view tries again. */
function cache<T>(read: () => Promise<T>, drop: () => void): Cached<T> {
	const value = read();
	value.catch(drop);
	return { at: Date.now(), value };
}
