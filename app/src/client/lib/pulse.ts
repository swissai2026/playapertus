import { useQueryClient } from "@tanstack/react-query";
import PartySocket from "partysocket";
import { useEffect } from "react";
import type { PulseEvent } from "../../shared/api";

/** A busy room finishes several rounds at once; the data page aggregates reload once per this window. */
const REFRESH_WINDOW_MS = 5000;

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
