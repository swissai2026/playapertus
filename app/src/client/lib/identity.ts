import { useEffect, useSyncExternalStore } from "react";

/**
 * Who this browser plays as. The server keeps the session in an httpOnly
 * cookie; the page only learns the public player id.
 */
let player: string | null = null;
let pending: Promise<string> | null = null;
const listeners = new Set<() => void>();

function notify() {
	for (const l of listeners) l();
}

/** Resolve (or create, on a first visit) this browser's session. */
export function ensureSession(): Promise<string> {
	pending ??= fetch("/api/session")
		.then((res) => {
			if (!res.ok) throw new Error(`session ${res.status}`);
			return res.json() as Promise<{ player: string }>;
		})
		.then(({ player: id }) => {
			player = id;
			notify();
			return id;
		})
		.catch((error: unknown) => {
			pending = null;
			throw error;
		});
	return pending;
}

/** Start over as a new player, after the server forgot the old session. */
export function renewSession(): Promise<string> {
	player = null;
	pending = null;
	notify();
	return ensureSession();
}

/** Forget this browser on the server, then continue as a fresh guest. */
export async function forgetDevice(): Promise<string> {
	await fetch("/api/session", { method: "DELETE" });
	return renewSession();
}

export function usePlayerId(): string | null {
	useEffect(() => {
		void ensureSession();
	}, []);
	return useSyncExternalStore(
		(listener) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		() => player,
	);
}
