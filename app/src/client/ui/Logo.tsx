import { useStyle } from "../styles/StyleProvider";
import { cx } from "./core";
import { Mark } from "./Mark";

/**
 * The Play Apertus logo: the talking Swiss flag beside the name. Each style sets the two words its own way;
 * `big` stacks them for a title screen.
 */
export function Logo({ big = false, className }: { big?: boolean; className?: string }) {
	const spec = useStyle();
	if (spec.shell === "terminal")
		return (
			<span className={cx("logo display", big && "logo-big", className)}>
				<Mark className="logo-mark" />
				<span>
					&gt; PLAY_<span className="logo-name">APERTUS</span>
					<span className="logo-cursor animate-blink" aria-hidden>
						_
					</span>
				</span>
			</span>
		);
	return (
		<span className={cx("logo", big && "logo-big", className)}>
			<Mark className="logo-mark" />
			<span className="logo-words display">
				<span className="logo-play">Play</span> <span className="logo-name">Apertus</span>
			</span>
		</span>
	);
}
