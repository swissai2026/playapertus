import { Server } from "partyserver";
import type { Evidence } from "../shared/evidence";

/** Fans out new evidence to everyone watching the findings page live. */
export class Pulse extends Server<Env> {
	static override options = { hibernate: true };

	announce(evidence: Evidence) {
		const { answers: _answers, contributions, ...rest } = evidence;
		this.broadcast(JSON.stringify({ t: "evidence", evidence: { ...rest, players: contributions.length } }));
	}
}
