import { Server } from "partyserver";
import type { DataStats } from "../shared/api";
import type { Evidence } from "../shared/evidence";
import { isModel } from "../shared/models";
import { dataStats, realRounds } from "./db/queries";

/** Longest an aggregate is kept: flags, reactions and deleted accounts change it without new evidence. */
const MAX_AGE_MS = 5 * 60_000;

interface Cached<T> {
	at: number;
	value: Promise<T>;
}

/**
 * The data page's single source: fans out new evidence to everyone watching live, and keeps the
 * aggregates it last computed until new evidence arrives. D1 is read once per change, not once per view.
 */
export class Pulse extends Server<Env> {
	static override options = { hibernate: true };

	/** Aggregates per model filter ("" for every model), each computed once since the last evidence. */
	#stats = new Map<string, Cached<DataStats>>();
	#rounds: Cached<number> | null = null;

	announce(evidence: Evidence) {
		this.#stats.clear();
		this.#rounds = null;
		const { answers: _answers, contributions, ...rest } = evidence;
		this.broadcast(JSON.stringify({ t: "evidence", evidence: { ...rest, players: contributions.length } }));
	}

	stats(filter: string | null): Promise<DataStats> {
		// Only known models make their own entry; anything else is the page for every model.
		const model = isModel(filter) ? filter : null;
		const key = model ?? "";
		const kept = this.#stats.get(key);
		if (fresh(kept)) return kept.value;
		const entry = cache(
			() => dataStats(this.env.DB, model),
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
