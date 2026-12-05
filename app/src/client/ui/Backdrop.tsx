import { motion } from "motion/react";
import { useStyle } from "../styles/StyleProvider";
import type { StyleSpec } from "../styles/styles";
import { cx } from "./core";

/** Height of the strip along the bottom of the big screen that quiet scenery is confined to; the screen layout leaves it free. */
export const GROUND: Partial<Record<StyleSpec["shell"], string>> = {
	lodge: "7vh",
};

/** Ambient background art for each style, behind everything. It never sits under text: quiet mode (the big screen, which fills the width) keeps only a ground strip along the bottom edge. */
export function Backdrop({ quiet = false }: { quiet?: boolean }) {
	const spec = useStyle();
	switch (spec.shell) {
		case "scatter":
			return <Doodles quiet={quiet} />;
		case "grid":
			return quiet ? null : <SwissCross />;
		case "lodge":
			return <Pines quiet={quiet} />;
		case "terminal":
			return null;
	}
}

/** Page content is 72rem wide and centred; decoration lives only in the side gutters beside it and appears once a gutter fits a shape. */
const GUTTER = "calc((100vw - 72rem) / 4 - 2.5rem)";

function Doodles({ quiet }: { quiet: boolean }) {
	if (quiet) return null;
	const items = [
		{ d: "M10 30 q10 -25 20 0 t20 0", side: "left", y: "52%", r: -12, c: "var(--s-accent)" },
		{ d: "M25 5 l6 14 15 1 -12 9 4 15 -13 -8 -13 8 4 -15 -12 -9 15 -1z", side: "right", y: "14%", r: 10, c: "var(--s-sun)" },
		{ d: "M5 25 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0", side: "right", y: "62%", r: 0, c: "var(--s-pop)" },
		{ d: "M5 40 L25 5 L45 40 Z", side: "left", y: "80%", r: 18, c: "var(--s-bot)" },
		{ d: "M5 15 h40 M5 25 h40 M5 35 h40", side: "left", y: "22%", r: -6, c: "var(--s-good)" },
	] as const;
	return (
		<div className="pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden min-[1400px]:block" aria-hidden>
			{items.map((it, i) => (
				<motion.svg
					key={it.d}
					viewBox="0 0 50 50"
					className="absolute size-20"
					style={{ [it.side]: GUTTER, top: it.y }}
					initial={{ rotate: it.r, scale: 0 }}
					animate={{ rotate: [it.r, it.r + 8, it.r], scale: 1, y: [0, -10, 0] }}
					transition={{ duration: 7 + i, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut", scale: { delay: i * 0.1, type: "spring" } }}
				>
					<path d={it.d} fill="none" stroke={it.c} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
				</motion.svg>
			))}
		</div>
	);
}

function SwissCross() {
	return (
		<div
			className="pointer-events-none fixed bottom-8 -z-10 hidden size-28 opacity-30 min-[1400px]:block"
			style={{ right: GUTTER }}
			aria-hidden
		>
			<svg viewBox="0 0 32 32">
				<path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="var(--s-accent)" />
			</svg>
		</div>
	);
}

/** Chalet: paper-cut silhouettes of the Alps, the way a Scherenschnitt cuts them: pine, edelweiss, a chalet. */
function Pines({ quiet }: { quiet: boolean }) {
	if (quiet) {
		return (
			<div className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[7vh] overflow-hidden" aria-hidden>
				<svg className="size-full" viewBox="0 0 1440 80" preserveAspectRatio="none">
					<path
						d={Array.from({ length: 36 }, (_, i) => `M${i * 40 - 6} 80L${i * 40 + 14} ${16 + ((i * 7) % 5) * 7}L${i * 40 + 34} 80z`).join(
							"",
						)}
						fill="var(--s-ink)"
						opacity="0.4"
					/>
				</svg>
			</div>
		);
	}
	const pine = "M25 2L38 22H31L43 40H34L47 60H29V74H21V60H3L16 40H7L19 22H12z";
	const flower = "M25 4L29 18L42 10L35 23L48 25L35 29L42 40L29 33L25 46L21 33L8 40L15 29L2 25L15 23L8 10L21 18z";
	const chalet = "M2 30L25 8L48 30H42V54H8V30zM21 54V40H29V54zM33 33a3 3 0 1 0 0.1 0";
	return (
		<div className="pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden min-[1400px]:block" aria-hidden>
			{[
				{ d: pine, side: "left", y: "18%", w: "w-16", r: 0 },
				{ d: flower, side: "right", y: "20%", w: "w-14", r: 8 },
				{ d: chalet, side: "left", y: "60%", w: "w-20", r: 0 },
				{ d: pine, side: "right", y: "58%", w: "w-14", r: 0 },
			].map((it, i) => (
				<motion.svg
					key={`${it.side}-${it.y}`}
					viewBox="0 0 50 80"
					className={cx("absolute", it.w)}
					style={{ [it.side]: GUTTER, top: it.y, transformOrigin: "50% 0" }}
					animate={{ rotate: [it.r - 2, it.r + 2, it.r - 2] }}
					transition={{ duration: 6 + i, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
				>
					<path d={it.d} fill="var(--s-ink)" opacity="0.82" fillRule="evenodd" />
					<path d={it.d} fill="none" stroke="var(--s-accent)" strokeWidth="1.5" transform="translate(2 3)" opacity="0.8" />
				</motion.svg>
			))}
		</div>
	);
}
