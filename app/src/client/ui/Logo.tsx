import { useStyle } from "../styles/StyleProvider";
import { cx } from "./core";
import { Robot } from "./Robot";

/**
 * The Play Apertus logo: the robot beside the name. Each style sets the two words its own way;
 * `big` stacks them for a title screen.
 */
export function Logo({ big = false, className }: { big?: boolean; className?: string }) {
	const spec = useStyle();
	if (spec.shell === "terminal")
		return (
			<span className={cx("logo display", big && "logo-big", className)}>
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
			<Robot className="logo-robot" weight={big ? 14 : 22} />
			<span className="logo-words display">
				<span className="logo-play">Play</span> <span className="logo-name">Apertus</span>
			</span>
		</span>
	);
}
