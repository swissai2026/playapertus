import PartySocket from "partysocket";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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

/** Floating reactions, kept outside the room state so a burst of them re-renders only the layer that draws them. */
export class ReactionFeed {
	private list: ReactionEvent[] = [];
	private nextId = 0;
	private listeners = new Set<() => void>();

	subscribe = (listener: () => void) => {
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	};

	snapshot = () => this.list;

	push(from: string, reaction: Reaction) {
		const id = ++this.nextId;
		this.set([...this.list.slice(-20), { id, from, reaction }]);
		setTimeout(() => this.set(this.list.filter((r) => r.id !== id)), 2600);
	}

	private set(list: ReactionEvent[]) {
		this.list = list;
		for (const l of this.listeners) l();
	}
}

export function useReactions(feed: ReactionFeed): ReactionEvent[] {
	return useSyncExternalStore(feed.subscribe, feed.snapshot);
}

/** What the game views need to talk to the party; it changes only when the clock skew does. */
export interface PartyHandle {
	/** Milliseconds to add to Date.now() to get server time. */
	skew: number;
	send(message: ClientMessage): void;
	act(action: unknown): void;
}

export interface PartyState {
	room: RoomView | null;
	connection: Connection;
	error: ErrorCode | null;
	reactions: ReactionFeed;
	party: PartyHandle;
}

/** Clock skew moves a little with every message; the countdowns only care about drift beyond this. */
const SKEW_TOLERANCE_MS = 150;

/**
 * Live connection to one party. Reconnects on its own (partysocket backs
 * off and retries), re-sends the profile on every reconnect and buffers
 * nothing: the server always sends a full room view.
 */
export function useParty(code: string, role: "player" | "screen"): PartyState {
	const [room, setRoom] = useState<RoomView | null>(null);
	const [connection, setConnection] = useState<Connection>("connecting");
	const [error, setError] = useState<ErrorCode | null>(null);
	const [reactions] = useState(() => new ReactionFeed());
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
				const skewNow = message.room.now - Date.now();
				setSkew((prev) => (Math.abs(prev - skewNow) < SKEW_TOLERANCE_MS ? prev : skewNow));
			} else if (message.t === "react") {
				reactions.push(message.from, message.reaction);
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
	}, [code, role, player, reactions]);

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

	// The host's look travels to the big screen, and follows the host's settings live.
	const style = useSettings((s) => s.style);
	const scheme = useSettings((s) => s.scheme);
	const hosting = room?.players.some((p) => p.id === room.you && p.host) ?? false;
	const shown = room?.look;
	useEffect(() => {
		if (!hosting || (shown?.style === style && shown?.scheme === scheme)) return;
		send({ t: "look", look: { style, scheme } });
	}, [hosting, shown?.style, shown?.scheme, style, scheme, send]);

	const party = useMemo(() => ({ skew, send, act }), [skew, send, act]);
	return { room, connection, error, reactions, party };
}
