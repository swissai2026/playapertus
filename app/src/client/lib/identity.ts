import { useEffect, useState } from "react";
import { useSettings } from "./settings";

/** Same derivation as the server: first 8 bytes of SHA-256(secret), hex. */
async function publicId(secret: string): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
	return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function usePlayerId(): string | null {
	const secret = useSettings((s) => s.secret);
	const [id, setId] = useState<string | null>(null);
	useEffect(() => {
		let live = true;
		void publicId(secret).then((v) => live && setId(v));
		return () => {
			live = false;
		};
	}, [secret]);
	return id;
}
