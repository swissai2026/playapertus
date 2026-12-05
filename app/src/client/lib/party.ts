import PartySocket from "partysocket";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientMessage, ErrorCode, Reaction, RoomView, ServerMessage } from "../../shared/protocol";
import { sound } from "../sound/engine";
import { usePlayerId } from "./identity";
import { getSettings, profileOf, useSettings } from "./settings";

export type Connection = "connecting" | "open" | "closed" | "offline";

export interface ReactionEvent {
	id: number;
	from: string;
	reaction: Reaction;
}

export interface PartyHandle {
	room: RoomView | null;
	connection: Connection;
	error: ErrorCode | null;
	reactions: ReactionEvent[];
	/** Milliseconds to add to Date.now() to get server time. */
	skew: number;
	send(message: ClientMessage): void;
	act(action: unknown): void;
}

/**
 * Live connection to one party. Reconnects on its own (partysocket backs
 * off and retries), re-sends the profile on every reconnect and buffers
 * nothing: the server always sends a full room view.
 */
export function useParty(code: string, role: "player" | "screen"): PartyHandle {
	const [room, setRoom] = useState<RoomView | null>(null);
	const [connection, setConnection] = useState<Connection>("connecting");
	const [error, setError] = useState<ErrorCode | null>(null);
	const [reactions, setReactions] = useState<ReactionEvent[]>([]);
	const [skew, setSkew] = useState(0);
	const socket = useRef<PartySocket | null>(null);
	// Players connect once their session cookie exists; the big screen needs none.
	const player = usePlayerId();
	const profileKey = useSettings((s) => JSON.stringify(profileOf(s)));

	useEffect(() => {
		if (role === "player" && player === null) return;
		const ws = new PartySocket({
			host: window.location.host,
			party: "party",
			room: code,
			query: { role },
		});
		socket.current = ws;
		let reactionId = 0;

		ws.addEventListener("open", () => {
			setConnection("open");
			setError(null);
			if (role === "player") ws.send(JSON.stringify({ t: "profile", profile: profileOf(getSettings()) } satisfies ClientMessage));
		});
		ws.addEventListener("close", (event) => {
			if (event.code === 4003) {
				setError("kicked");
				ws.close();
			}
			setConnection(navigator.onLine ? "closed" : "offline");
		});
		ws.addEventListener("message", (event) => {
			const message = JSON.parse(event.data as string) as ServerMessage;
			if (message.t === "room") {
				setRoom(message.room);
				setSkew(message.room.now - Date.now());
			} else if (message.t === "react") {
				const id = ++reactionId;
				setReactions((list) => [...list.slice(-20), { id, from: message.from, reaction: message.reaction }]);
				setTimeout(() => setReactions((list) => list.filter((r) => r.id !== id)), 2600);
			} else if (message.t === "error") {
				setError(message.code);
				if (message.code !== "kicked") {
					sound.play("error");
					setTimeout(() => setError((e) => (e === message.code ? null : e)), 3000);
				}
			}
		});
		const offline = () => setConnection("offline");
		const online = () => ws.reconnect();
		window.addEventListener("offline", offline);
		window.addEventListener("online", online);
		return () => {
			window.removeEventListener("offline", offline);
			window.removeEventListener("online", online);
			ws.close();
			socket.current = null;
		};
	}, [code, role, player]);

	// Profile edits while connected.
	useEffect(() => {
		const ws = socket.current;
		if (role !== "player" || !ws || ws.readyState !== WebSocket.OPEN) return;
		ws.send(JSON.stringify({ t: "profile", profile: JSON.parse(profileKey) } satisfies ClientMessage));
	}, [profileKey, role]);

	const send = useCallback((message: ClientMessage) => {
		socket.current?.send(JSON.stringify(message));
	}, []);
	const act = useCallback((action: unknown) => send({ t: "act", action }), [send]);

	return { room, connection, error, reactions, skew, send, act };
}
