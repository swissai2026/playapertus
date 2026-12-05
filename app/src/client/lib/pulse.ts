import { useQueryClient } from "@tanstack/react-query";
import PartySocket from "partysocket";
import { useEffect, useState } from "react";
import type { PulseEvent } from "../../shared/api";

/** New rounds as they happen anywhere, for the Atlas live feed. */
export function usePulse(limit = 12): PulseEvent["evidence"][] {
	const [items, setItems] = useState<PulseEvent["evidence"][]>([]);
	const queries = useQueryClient();
	useEffect(() => {
		const ws = new PartySocket({ host: window.location.host, party: "pulse", room: "atlas" });
		ws.addEventListener("message", (e) => {
			const event = JSON.parse(e.data as string) as PulseEvent;
			if (event.t !== "evidence") return;
			setItems((list) => [event.evidence, ...list].slice(0, limit));
			void queries.invalidateQueries({ queryKey: ["atlas"] });
		});
		return () => ws.close();
	}, [limit, queries]);
	return items;
}
