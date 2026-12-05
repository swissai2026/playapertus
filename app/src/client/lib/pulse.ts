import { useQueryClient } from "@tanstack/react-query";
import PartySocket from "partysocket";
import { useEffect } from "react";
import type { PulseEvent } from "../../shared/api";

/** The server keeps the aggregates for a minute, so the page reloads them at most once per minute. */
const REFRESH_WINDOW_MS = 60_000;

/** Reloads the data page as rounds finish anywhere, so the page stays live without polling. */
export function useLiveData() {
	const queries = useQueryClient();
	useEffect(() => {
		const ws = new PartySocket({ host: window.location.host, party: "pulse", room: "data" });
		let refresh: number | undefined;
		ws.addEventListener("message", (e) => {
			const event = JSON.parse(e.data as string) as PulseEvent;
			if (event.t !== "evidence") return;
			refresh ??= window.setTimeout(() => {
				refresh = undefined;
				void queries.invalidateQueries({ queryKey: ["data"] });
			}, REFRESH_WINDOW_MS);
		});
		return () => {
			window.clearTimeout(refresh);
			ws.close();
		};
	}, [queries]);
}
