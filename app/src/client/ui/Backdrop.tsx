import { motion } from "motion/react";
import { useStyle } from "../styles/StyleProvider";
import { cx } from "./core";

/** Ambient background art for each style, behind everything. Quiet mode keeps game screens calm: faint, and gone on phones where text fills the width. */
export function Backdrop({ quiet = false }: { quiet?: boolean }) {
	const spec = useStyle();
	switch (spec.shell) {
		case "scatter":
			return <Doodles quiet={quiet} />;
		case "cabinet":
			return <NeonFloor />;
		case "float":
			return <Mountains />;
		case "grid":
			return <SwissCross />;
		default:
			return null;
	}
}

function Doodles({ quiet }: { quiet: boolean }) {
	const items = [
		{ d: "M10 30 q10 -25 20 0 t20 0", x: "1.5%", y: "40%", r: -12, c: "var(--s-accent)" },
		{ d: "M25 5 l6 14 15 1 -12 9 4 15 -13 -8 -13 8 4 -15 -12 -9 15 -1z", x: "88%", y: "12%", r: 10, c: "var(--s-sun)" },
		{ d: "M5 25 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0", x: "80%", y: "70%", r: 0, c: "var(--s-pop)" },
		{ d: "M5 40 L25 5 L45 40 Z", x: "10%", y: "78%", r: 18, c: "var(--s-bot)" },
		{ d: "M5 15 h40 M5 25 h40 M5 35 h40", x: "92%", y: "52%", r: -6, c: "var(--s-good)" },
	];
	return (
		<div className={cx("pointer-events-none fixed inset-0 -z-10 overflow-hidden", quiet && "opacity-25 max-sm:hidden")} aria-hidden>
			{items.map((it, i) => (
				<motion.svg
					key={it.d}
					viewBox="0 0 50 50"
					className="absolute size-16 sm:size-24"
					style={{ left: it.x, top: it.y }}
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

function NeonFloor() {
	return (
		<div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
			{/* The sun sets into the horizon, low on the screen so text rarely crosses it. The tilted grid's far edge lands about 9% up. */}
			<div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_91%,color-mix(in_srgb,var(--s-accent)_35%,transparent),transparent)]" />
			<div className="absolute inset-x-0 top-0 bottom-[9%] overflow-hidden">
				<div className="absolute bottom-0 left-1/2 size-[38vmin] -translate-x-1/2 translate-y-[45%] rounded-full bg-[linear-gradient(180deg,#fff35c,#ff2bd6_70%)] opacity-70 [mask:repeating-linear-gradient(180deg,#000_0_10px,transparent_10px_14px)]" />
			</div>
			<div className="absolute inset-x-[-50%] bottom-0 h-[30%] origin-bottom [mask-image:linear-gradient(to_top,#000_35%,transparent)] [transform:perspective(400px)_rotateX(62deg)]">
				<motion.div
					className="absolute inset-0 bg-[linear-gradient(var(--grid)_2px,transparent_2px),linear-gradient(90deg,var(--grid)_2px,transparent_2px)] [--grid:color-mix(in_srgb,var(--s-pop)_55%,transparent)] bg-[size:60px_60px]"
					animate={{ backgroundPositionY: ["0px", "60px"] }}
					transition={{ duration: 1.6, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
				/>
			</div>
		</div>
	);
}

function Mountains() {
	return (
		<div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
			{/* Phones: rising behind the far ridge, clear of the page title. Wider screens: high in the sky, right of the content. */}
			<motion.div
				className="absolute right-[8%] bottom-[15vw] size-20 rounded-full sm:top-[12%] sm:right-[14%] sm:bottom-auto sm:size-28 bg-[radial-gradient(circle,#fff6d8,#f5b94a_60%,transparent_70%)] opacity-80 blur-[2px]"
				animate={{ y: [0, -12, 0] }}
				transition={{ duration: 14, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
			/>
			<svg className="absolute bottom-0 w-full" viewBox="0 0 1440 420" preserveAspectRatio="none">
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
		<div className="pointer-events-none fixed -right-24 -bottom-24 -z-10 size-96 opacity-[0.06] max-sm:hidden" aria-hidden>
			<svg viewBox="0 0 32 32">
				<path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="var(--s-accent)" />
			</svg>
		</div>
	);
}
