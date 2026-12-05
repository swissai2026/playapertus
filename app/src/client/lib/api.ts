import type { AtlasData, MeData } from "../../shared/api";
import { getSettings } from "./settings";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
	const res = await fetch(path, {
		...init,
		headers: { "x-player-secret": getSettings().secret, ...init.headers },
	});
	if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
	return (res.status === 204 ? null : await res.json()) as T;
}

export const api = {
	createParty: () => request<{ code: string }>("/api/party", { method: "POST" }),
	atlas: () => request<AtlasData>("/api/atlas"),
	me: () => request<MeData>("/api/me"),
	exportMe: () => request<unknown>("/api/me/export"),
	forgetAnswers: () => request<null>("/api/me/answers", { method: "DELETE" }),
	deleteMe: () => request<null>("/api/me", { method: "DELETE" }),
};
