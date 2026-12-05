import { motion } from "motion/react";
import type { ReactNode } from "react";
import { BLEND } from "../art/kit";
import { useStyle } from "../styles/StyleProvider";
import type { StyleSpec } from "../styles/styles";
import { cx } from "./core";

/** Height of the strip along the bottom of the big screen that quiet scenery is confined to; the screen layout leaves it free. */
export const GROUND: Partial<Record<StyleSpec["shell"], string>> = {
	cabinet: "8vh",
	float: "10vh",
	parade: "8vh",
	lodge: "7vh",
	board: "5vh",
};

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
		case "masthead":
			return quiet ? null : <Extra />;
		case "lodge":
			return <Pines quiet={quiet} />;
		case "parade":
			return <Equalizer quiet={quiet} />;
		case "board":
			return <Platform quiet={quiet} />;
		case "zine":
			return quiet ? null : <Misprint />;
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

/** A pile of decoration for the two side gutters of the wide page; hidden wherever a gutter cannot hold it. */
function Gutters({ children }: { children: ReactNode }) {
	return (
		<div className="pointer-events-none fixed inset-0 -z-10 hidden overflow-hidden min-[1400px]:block" aria-hidden>
			{children}
		</div>
	);
}

/** Kiosk: a tabloid starburst on one side, a halftone photo on the other. */
function Extra() {
	const burst = Array.from({ length: 24 }, (_, i) => {
		const a = (i / 24) * Math.PI * 2;
		const r = i % 2 ? 34 : 48;
		return `${50 + Math.cos(a) * r},${50 + Math.sin(a) * r}`;
	}).join(" ");
	const dots: ReactNode[] = [];
	for (let y = 0; y < 8; y++)
		for (let x = 0; x < 8; x++) dots.push(<circle key={`${x}-${y}`} cx={6 + x * 12} cy={6 + y * 12} r={1 + ((x + y) / 14) * 4.6} />);
	return (
		<Gutters>
			<motion.svg
				viewBox="0 0 100 100"
				className="absolute size-24"
				style={{ left: GUTTER, top: "22%" }}
				initial={{ scale: 0, rotate: -30 }}
				animate={{ scale: 1, rotate: -12 }}
				transition={{ type: "spring", stiffness: 300, damping: 12 }}
			>
				<polygon points={burst} fill="var(--s-accent)" stroke="var(--s-ink)" strokeWidth="3" strokeLinejoin="miter" />
				<text x="50" y="66" textAnchor="middle" fontSize="48" fill="var(--s-on-accent)" fontFamily="var(--s-font-display)">
					!
				</text>
			</motion.svg>
			<svg viewBox="0 0 100 100" className="absolute size-24 opacity-70" style={{ right: GUTTER, top: "58%" }} fill="var(--s-ink)">
				{dots}
			</svg>
			<svg viewBox="0 0 100 100" className="absolute size-20" style={{ left: GUTTER, top: "68%" }}>
				<path d="M8 20h84M8 36h84M8 52h60M8 68h84M8 84h40" stroke="var(--s-ink)" strokeWidth="6" />
			</svg>
		</Gutters>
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
		<Gutters>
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
		</Gutters>
	);
}

/** Rave: a speaker stack's equalizer; across the bottom on the big screen, in the gutters elsewhere. */
function Equalizer({ quiet }: { quiet: boolean }) {
	const colors = ["var(--s-accent)", "var(--s-sun)", "var(--s-pop)", "var(--s-bot)"];
	const bars = (count: number, height: string) =>
		Array.from({ length: count }, (_, i) => (
			<motion.span
				// biome-ignore lint/suspicious/noArrayIndexKey: a fixed row of bars
				key={i}
				className="w-full origin-bottom rounded-t-full"
				style={{ height, background: colors[i % colors.length] }}
				animate={{ scaleY: [0.25 + ((i * 37) % 10) / 20, 1, 0.3 + ((i * 53) % 10) / 25] }}
				transition={{ duration: 0.5 + ((i * 17) % 7) / 10, repeat: Number.POSITIVE_INFINITY, repeatType: "mirror", ease: "easeInOut" }}
			/>
		));
	if (quiet) {
		return (
			<div className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 flex h-[8vh] items-end gap-1 overflow-hidden px-2" aria-hidden>
				{bars(48, "100%")}
			</div>
		);
	}
	return (
		<Gutters>
			<div className="absolute bottom-0 flex h-[44vh] w-24 items-end gap-1" style={{ left: GUTTER }}>
				{bars(5, "100%")}
			</div>
			<div className="absolute bottom-0 flex h-[44vh] w-24 items-end gap-1" style={{ right: GUTTER }}>
				{bars(5, "100%")}
			</div>
			<motion.svg
				viewBox="0 0 50 50"
				className="absolute size-20"
				style={{ right: GUTTER, top: "16%" }}
				animate={{ y: [0, -22, 0], rotate: [-8, 8, -8] }}
				transition={{ duration: 1.8, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
			>
				<circle cx="25" cy="25" r="22" fill="var(--s-sun)" stroke="var(--s-ink)" strokeWidth="3" />
				<path d="M13 19h9M28 19h9" stroke="var(--s-ink)" strokeWidth="4" strokeLinecap="round" />
				<path d="M13 29q12 14 24 0z" fill="var(--s-ink)" />
			</motion.svg>
			<motion.svg
				viewBox="0 0 50 50"
				className="absolute size-16"
				style={{ left: GUTTER, top: "14%" }}
				animate={{ y: [0, -16, 0], rotate: [10, -10, 10] }}
				transition={{ duration: 1.4, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
			>
				<path
					d="M25 3l6 14 15 1-11 10 4 15-14-8-14 8 4-15L4 18l15-1z"
					fill="var(--s-accent)"
					stroke="var(--s-ink)"
					strokeWidth="3"
					strokeLinejoin="round"
				/>
			</motion.svg>
		</Gutters>
	);
}

/** Post: the platform. A station clock whose red hand sweeps once a minute and stops a moment at the top, and the sign boards. */
function Platform({ quiet }: { quiet: boolean }) {
	if (quiet) {
		return (
			<div className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[5vh] border-ink border-t-4 bg-sun" aria-hidden>
				<div className="h-full opacity-60 [background:repeating-linear-gradient(90deg,var(--s-ink)_0_6px,transparent_6px_24px)]" />
			</div>
		);
	}
	const ticks = Array.from({ length: 60 }, (_, i) => {
		const a = (i / 60) * Math.PI * 2;
		const r0 = i % 5 ? 41 : 37;
		return `M${50 + Math.sin(a) * r0} ${50 - Math.cos(a) * r0}L${50 + Math.sin(a) * 44} ${50 - Math.cos(a) * 44}`;
	}).join("");
	return (
		<Gutters>
			<svg viewBox="0 0 100 100" className="absolute size-24" style={{ left: GUTTER, top: "20%" }}>
				<circle cx="50" cy="50" r="48" fill="var(--s-surface)" stroke="var(--s-ink)" strokeWidth="4" />
				<path d={ticks} stroke="var(--s-ink)" strokeWidth="1.6" />
				<path d="M50 50V22" stroke="var(--s-ink)" strokeWidth="5" strokeLinecap="butt" transform="rotate(35 50 50)" />
				<path d="M50 50V12" stroke="var(--s-ink)" strokeWidth="3.4" transform="rotate(200 50 50)" />
				<g className="origin-center [animation:post-sweep_60s_linear_infinite]" style={{ transformOrigin: "50px 50px" }}>
					<path d="M50 60V10" stroke="#d40000" strokeWidth="1.8" />
					<circle cx="50" cy="12" r="5" fill="#d40000" />
				</g>
			</svg>
			<svg viewBox="0 0 100 100" className="absolute size-20" style={{ right: GUTTER, top: "24%" }}>
				<rect x="4" y="4" width="92" height="92" rx="14" fill="var(--s-sun)" stroke="var(--s-ink)" strokeWidth="4" />
				<path d="M24 44h34V30l24 20-24 20V56H24z" fill="var(--s-ink)" />
			</svg>
			<svg viewBox="0 0 100 100" className="absolute size-20" style={{ right: GUTTER, top: "56%" }}>
				<rect x="4" y="4" width="92" height="92" rx="14" fill="var(--s-ink)" />
				<circle cx="50" cy="26" r="9" fill="var(--s-sun)" />
				<path d="M40 42h20v36H40z" fill="var(--s-sun)" />
			</svg>
			<svg viewBox="0 0 100 100" className="absolute size-20" style={{ left: GUTTER, top: "58%" }}>
				<rect x="4" y="4" width="92" height="92" rx="14" fill="var(--s-surface)" stroke="var(--s-ink)" strokeWidth="4" />
				<path d="M18 40l32-20 32 20v34H18z" fill="var(--s-pop)" />
				<path d="M18 40h64" stroke="var(--s-ink)" strokeWidth="4" />
			</svg>
		</Gutters>
	);
}

/** Riso: shapes in two spot inks printed a little off register, drifting back into place and out again. */
function Misprint() {
	const jitter = { x: [0, 5, -3, 0], y: [0, -4, 3, 0] };
	const loop = (d: number) => ({ duration: d, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" as const });
	return (
		<Gutters>
			<div className="absolute size-24" style={{ left: "5.5rem", top: "24%" }}>
				<motion.div
					className="absolute inset-0 rounded-full bg-accent opacity-60 [mix-blend-mode:var(--s-blend)]"
					animate={jitter}
					transition={loop(7)}
				/>
				<motion.div
					className="absolute inset-0 rounded-full bg-pop [mix-blend-mode:var(--s-blend)] opacity-70"
					animate={{ x: [0, -5, 3, 0], y: [0, 4, -3, 0] }}
					transition={loop(7)}
				/>
			</div>
			<svg viewBox="0 0 100 100" className="absolute size-24" style={{ right: GUTTER, top: "18%" }}>
				<path d="M50 8L94 88H6z" fill="var(--s-sun)" style={{ mixBlendMode: BLEND }} />
				<path d="M50 8L94 88H6z" fill="none" stroke="var(--s-pop)" strokeWidth="3" transform="translate(5 4)" />
			</svg>
			<svg viewBox="0 0 100 40" className="absolute w-24" style={{ left: "5.5rem", top: "62%" }}>
				<path d="M4 20q11-24 23 0t23 0t23 0t23 0" fill="none" stroke="var(--s-pop)" strokeWidth="7" strokeLinecap="round" />
				<path
					d="M4 20q11-24 23 0t23 0t23 0t23 0"
					fill="none"
					stroke="var(--s-accent)"
					strokeWidth="7"
					strokeLinecap="round"
					transform="translate(3 3)"
					style={{ mixBlendMode: BLEND }}
				/>
			</svg>
			<svg viewBox="0 0 100 100" className="absolute size-20" style={{ right: GUTTER, top: "60%" }}>
				<defs>
					<pattern id="riso-dots" width="9" height="9" patternUnits="userSpaceOnUse">
						<circle cx="4.5" cy="4.5" r="2.6" fill="var(--s-accent)" />
					</pattern>
				</defs>
				<rect x="6" y="6" width="88" height="88" rx="20" fill="url(#riso-dots)" />
				<rect x="6" y="6" width="88" height="88" rx="20" fill="none" stroke="var(--s-ink)" strokeWidth="3" transform="translate(-3 -2)" />
			</svg>
		</Gutters>
	);
}
