import { MARK } from "../../shared/mark";
import { cx } from "./core";

/**
 * The Play Apertus mark, the Swiss flag as a speech bubble, because every game is about how Swiss people talk.
 * Painted with the style's own tokens (bubble in the accent, outline in ink), so every style gets its own flag;
 * each style sheet decides whether it casts a shadow and whether the talk lines show.
 */
export function Mark({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 512 512" className={cx("mark", className)} aria-hidden>
			<g transform={MARK.tilt} strokeWidth={MARK.outline} strokeLinejoin="round">
				<path className="mark-shadow" d={MARK.bubble} transform={`translate(${MARK.shadowOffset} ${MARK.shadowOffset})`} />
				<path className="mark-bubble" d={MARK.bubble} />
				<path className="mark-cross" d={MARK.cross} transform={MARK.crossTilt} />
			</g>
			<g className="mark-talk" fill="none" strokeWidth={MARK.talkWidth} strokeLinecap="round">
				{MARK.talk.map((d) => (
					<path key={d} d={d} />
				))}
			</g>
		</svg>
	);
}
