import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { useT } from "../i18n";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Shell } from "../ui/Shell";

export function NotFoundPage() {
	const t = useT();
	const spec = useStyle();
	return (
		<Shell>
			<div className="mx-auto flex max-w-lg flex-col items-center py-16 text-center">
				<motion.div
					animate={{ rotate: spec.motion.tilt ? [0, -8, 8, 0] : 0, y: [0, -8, 0] }}
					transition={{ duration: 3, repeat: Number.POSITIVE_INFINITY }}
				>
					<Avatar id="apertus" name="Apertus" size={120} bot />
				</motion.div>
				<div className="display mt-6 text-8xl text-accent-ink">404</div>
				<h1 className="mt-2 text-4xl">{t.notFound.title}</h1>
				<p className="mt-3 text-lg text-muted">{t.notFound.body}</p>
				<Link to="/" className="btn btn-primary mt-8">
					{t.notFound.home}
				</Link>
			</div>
		</Shell>
	);
}
