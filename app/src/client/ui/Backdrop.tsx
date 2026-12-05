import { motion } from "motion/react";
import { useStyle } from "../styles/StyleProvider";
import type { StyleSpec } from "../styles/styles";
import { cx } from "./core";

/** Height of the strip along the bottom of the big screen that quiet scenery is confined to; the screen layout leaves it free. */
export const GROUND: Partial<Record<StyleSpec["shell"], string>> = { cabinet: "8vh", float: "10vh" };

/** Ambient background art for each style, behind everything. It never sits under text: quiet mode (the big screen, which fills the width) keeps only a ground strip along the bottom edge. */
export function Backdrop({ quiet = false }: { quiet?: boolean }) {
	const spec = useStyle();
	switch (spec.shell) {
		case "scatter":
			return <Doodles quiet={quiet} />;
		case "cabinet":
			return <NeonFloor quiet={quiet} />;
		case "float":
			return <Mountains quiet={quiet} />;
		case "grid":
			return quiet ? null : <SwissCross />;
		default:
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

function NeonFloor({ quiet }: { quiet: boolean }) {
	return (
		<div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
			{quiet ? (
				<div className="absolute inset-x-0 bottom-0 h-[8vh] bg-[radial-gradient(ellipse_60%_100%_at_50%_100%,color-mix(in_srgb,var(--s-accent)_30%,transparent),transparent)]" />
			) : (
				<>
					{/* The sun sets into the horizon, low on the screen so text rarely crosses it. The tilted grid's far edge lands about 9% up. */}
					<div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_91%,color-mix(in_srgb,var(--s-accent)_35%,transparent),transparent)]" />
					<div className="absolute inset-x-0 top-0 bottom-[9%] overflow-hidden">
						<div className="absolute bottom-0 left-1/2 size-[38vmin] -translate-x-1/2 translate-y-[45%] rounded-full bg-[linear-gradient(180deg,#fff35c,#ff2bd6_70%)] opacity-70 [mask:repeating-linear-gradient(180deg,#000_0_10px,transparent_10px_14px)]" />
					</div>
				</>
			)}
			<div
				className={cx(
					"absolute inset-x-[-50%] bottom-0 origin-bottom [mask-image:linear-gradient(to_top,#000_35%,transparent)] [transform:perspective(400px)_rotateX(62deg)]",
					quiet ? "h-[16vh]" : "h-[30%]",
				)}
			>
				<motion.div
					className="absolute inset-0 bg-[linear-gradient(var(--grid)_2px,transparent_2px),linear-gradient(90deg,var(--grid)_2px,transparent_2px)] [--grid:color-mix(in_srgb,var(--s-pop)_55%,transparent)] bg-[size:60px_60px]"
					animate={{ backgroundPositionY: ["0px", "60px"] }}
					transition={{ duration: 1.6, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
				/>
			</div>
		</div>
	);
}

function Mountains({ quiet }: { quiet: boolean }) {
	return (
		<div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
			{/* Rising behind the far ridge: low on the screen, so titles and the room code never sit on it. */}
			{!quiet && (
				<motion.div
					className="absolute right-[8%] bottom-[13vw] size-[max(5rem,8vw)] rounded-full bg-[radial-gradient(circle,#fff6d8,#f5b94a_60%,transparent_70%)] opacity-80 blur-[2px]"
					animate={{ y: [0, -12, 0] }}
					transition={{ duration: 14, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
				/>
			)}
			<svg className={cx("absolute bottom-0 w-full", quiet && "h-[10vh]")} viewBox="0 0 1440 420" preserveAspectRatio="none">
				<path
					d="M0 300 L180 170 L300 240 L470 90 L620 230 L760 140 L930 260 L1090 120 L1260 230 L1440 160 V420 H0Z"
					fill="var(--s-range-far)"
				/>
				<path
					d="M470 90 L520 135 L495 132 L470 150 L450 128 L430 140Z M1090 120 L1135 160 L1110 158 L1090 172 L1070 155 L1050 165Z"
					fill="var(--s-snow)"
				/>
				<path d="M0 340 L220 240 L380 310 L560 200 L740 300 L900 230 L1100 320 L1300 250 L1440 300 V420 H0Z" fill="var(--s-range-mid)" />
				<path d="M0 380 L260 330 L520 370 L780 320 L1040 365 L1300 330 L1440 350 V420 H0Z" fill="var(--s-range-near)" />
			</svg>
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
