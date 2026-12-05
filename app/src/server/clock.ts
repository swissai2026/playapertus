/** Set by Vite from the TIME_SCALE environment variable; absent when tests import the server directly. */
declare const __TIME_SCALE__: number | undefined;

/** How many times faster game timers run: 1 in play, higher on the test server. */
const TIME_SCALE = Math.max(1, typeof __TIME_SCALE__ === "number" ? __TIME_SCALE__ : 1);

/** A timer length as it runs on this server. */
export function scaled(ms: number): number {
	return Math.round(ms / TIME_SCALE);
}
