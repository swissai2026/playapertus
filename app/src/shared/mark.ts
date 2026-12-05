/**
 * The Play Apertus mark: the Swiss flag as a speech bubble. One drawing in a 512 x 512 box, shared by the
 * in-app logo and the script that paints the favicon and app icons.
 */
export const MARK = {
	/** A hand-drawn square with a speech tail at the bottom left. */
	bubble:
		"M118 86C196 78 312 82 386 88Q424 91 425 128C429 204 425 288 421 346Q419 384 381 386L226 390L114 466L144 388Q96 386 92 348C88 276 86 192 88 124Q90 88 118 86Z",
	cross: "M222 128L292 126L293 200L367 199L368 271L294 272L295 348L224 349L223 274L148 275L147 202L222 201Z",
	/** Three strokes off the top right corner: the flag is talking. */
	talk: ["M438 74L470 46", "M456 124L496 118", "M400 46L408 14"],
	/** The bubble leans left; the cross sits a touch straighter, like it was stuck on by hand. */
	tilt: "rotate(-7 256 256)",
	crossTilt: "rotate(5 257 237)",
	shadowOffset: 20,
	outline: 20,
	talkWidth: 18,
} as const;
