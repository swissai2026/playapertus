/**
 * Players are anonymous. A device keeps a random secret; the public id
 * shown to others is a short hash of it, so knowing someone's id does
 * not let you act as them or read their profile page.
 */
export async function playerIdFromSecret(secret: string): Promise<string | null> {
	if (!/^[a-f0-9]{32,64}$/.test(secret)) return null;
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
	return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
