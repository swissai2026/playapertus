import { useQueryClient } from "@tanstack/react-query";
import PartySocket from "partysocket";
import { useEffect, useState } from "react";
import type { PulseEvent } from "../../shared/api";

/** A busy room finishes several rounds at once; the findings aggregates reload once per this window. */
const REFRESH_WINDOW_MS = 5000;

/** New rounds as they happen anywhere, for the live feed on the findings page. */
export function usePulse(limit = 12): PulseEvent["evidence"][] {
	const [items, setItems] = useState<PulseEvent["evidence"][]>([]);
	const queries = useQueryClient();
	useEffect(() => {
		const ws = new PartySocket({ host: window.location.host, party: "pulse", room: "findings" });
		let refresh: number | undefined;
		ws.addEventListener("message", (e) => {
			const event = JSON.parse(e.data as string) as PulseEvent;
			if (event.t !== "evidence") return;
			setItems((list) => [event.evidence, ...list].slice(0, limit));
			refresh ??= window.setTimeout(() => {
				refresh = undefined;
				void queries.invalidateQueries({ queryKey: ["findings"] });
			}, REFRESH_WINDOW_MS);
		});
		return () => {
			window.clearTimeout(refresh);
			ws.close();
		};
	}, [limit, queries]);
	return items;
}
