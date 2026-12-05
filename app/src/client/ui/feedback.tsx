import type confetti from "canvas-confetti";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { type CSSProperties, memo, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { cx } from "./core";

/** Countdown ring for a phase deadline (server time), ticking near the end. */
export function Timer({ deadline, skew, total, size = 56 }: { deadline: number | null; skew: number; total: number; size?: number }) {
	const [clock, setClock] = useState(() => syncClock(deadline, skew));
	const lastSecond = useRef<number | null>(null);
	useEffect(() => {
		if (deadline === null) return;
		setClock(syncClock(deadline, skew));
		const tick = () => {
			const left = Math.max(0, Math.ceil((deadline - Date.now() - skew) / 1000));
			setClock((c) => (c.seconds === left ? c : { ...c, seconds: left }));
			if (left !== lastSecond.current && left <= 5 && left > 0) sound.play(left <= 3 ? "urgent" : "tick");
			lastSecond.current = left;
		};
		tick();
		const id = window.setInterval(tick, 200);
		return () => window.clearInterval(id);
	}, [deadline, skew]);
	if (deadline === null) return null;
	const { seconds, leftMs } = clock;
	const r = 22;
	const c = 2 * Math.PI * r;
	const urgent = seconds <= 5;
	return (
		<motion.div
			className={cx("relative grid place-items-center", urgent && "text-bad")}
			style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}
			animate={urgent ? { scale: [1, 1.12, 1] } : { scale: 1 }}
			transition={urgent ? { duration: 0.5, repeat: Number.POSITIVE_INFINITY } : undefined}
			role="timer"
			aria-label={`${seconds}s`}
		>
			<svg viewBox="0 0 50 50" className="-rotate-90 absolute inset-0">
				<circle cx="25" cy="25" r={r} fill="var(--s-raised)" stroke="var(--s-line)" strokeWidth="3" opacity="0.6" />
				<circle
					cx="25"
					cy="25"
					r={r}
					fill="none"
					stroke={urgent ? "var(--s-bad)" : "var(--s-accent)"}
					strokeWidth="4"
					strokeLinecap="round"
					strokeDasharray={c}
					style={
						{
							"--ring": c,
							animation: `drain ${Math.max(total, 1)}ms linear ${leftMs - total}ms forwards`,
						} as CSSProperties
					}
				/>
			</svg>
			<span className="display relative text-lg tabular-nums" style={{ fontSize: `${(size * 0.36) / 16}rem` }}>
				{seconds}
			</span>
		</motion.div>
	);
}

/** Time left when the deadline or the clock skew last changed; the ring animates from there. */
function syncClock(deadline: number | null, skew: number) {
	const leftMs = deadline === null ? 0 : Math.max(0, deadline - Date.now() - skew);
	return { leftMs, seconds: Math.ceil(leftMs / 1000) };
}

/** The QR encoder loads with the first code shown; the white square holds its place meanwhile. */
export function QrCode({ value, className }: { value: string; className?: string }) {
	const [svg, setSvg] = useState("");
	useEffect(() => {
		let live = true;
		void import("uqr").then(({ renderSVG }) => {
			if (live) setSvg(renderSVG(value, { border: 1, whiteColor: "#ffffff", blackColor: "#000000" }));
		});
		return () => {
			live = false;
		};
	}, [value]);
	return (
		<div
			className={cx("aspect-square overflow-hidden rounded-lg bg-white p-2 [&>svg]:h-full [&>svg]:w-full", className)}
			// biome-ignore lint/security/noDangerouslySetInnerHtml: uqr renders a trusted SVG string
			dangerouslySetInnerHTML={{ __html: svg }}
		/>
	);
}

/** Number that counts up when it changes: digits roll, or flip like a departure board. */
export const CountUp = memo(function CountUp({ value, className }: { value: number; className?: string }) {
	return useStyle().counter === "flip" ? (
		<FlipCount value={value} className={className} />
	) : (
		<RollCount value={value} className={className} />
	);
});

/** Each digit is a split-flap cell; those that change flip through the numbers in between. */
function FlipCount({ value, className }: { value: number; className?: string }) {
	const [shown, setShown] = useState(value);
	const from = useRef(value);
	useEffect(() => {
		const start = from.current;
		from.current = value;
		if (start === value) return;
		const steps = Math.min(8, Math.abs(value - start));
		let i = 0;
		const timer = window.setInterval(() => {
			i += 1;
			setShown(i >= steps ? value : Math.round(start + ((value - start) * i) / steps));
			if (i >= steps) window.clearInterval(timer);
		}, 90);
		return () => window.clearInterval(timer);
	}, [value]);
	const text = shown.toLocaleString("de-CH");
	return (
		<span className={cx("tabular-nums", className)}>
			<span className="sr-only">{value.toLocaleString("de-CH")}</span>
			<span aria-hidden>
				{[...text].map((ch, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: a cell flips when its position shows a new character
					<span key={`${i}-${ch}`} className="flap">
						{ch}
					</span>
				))}
			</span>
		</span>
	);
}

function RollCount({ value, className }: { value: number; className?: string }) {
	const mv = useMotionValue(value);
	const rounded = useTransform(mv, (v) => Math.round(v).toLocaleString("de-CH"));
	useEffect(() => {
		const controls = animate(mv, value, { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] });
		return () => controls.stop();
	}, [mv, value]);
	return <motion.span className={cx("tabular-nums", className)}>{rounded}</motion.span>;
}

/** Text that types itself out in typewriter styles, fades in elsewhere. */
export function Reveal({ text, className, speed = 28 }: { text: string; className?: string; speed?: number }) {
	const spec = useStyle();
	const [shown, setShown] = useState(spec.typewriter ? 0 : text.length);
	useEffect(() => {
		if (!spec.typewriter) {
			setShown(text.length);
			return;
		}
		setShown(0);
		let i = 0;
		const timer = window.setInterval(() => {
			i += 1;
			setShown(i);
			if (i % 3 === 0) sound.play("type");
			if (i >= text.length) window.clearInterval(timer);
		}, speed);
		return () => window.clearInterval(timer);
	}, [text, spec.typewriter, speed]);
	if (!spec.typewriter) {
		return (
			<motion.span
				className={className}
				initial={{ opacity: 0, filter: "blur(6px)" }}
				animate={{ opacity: 1, filter: "blur(0px)" }}
				transition={{ duration: 0.5 }}
			>
				{text}
			</motion.span>
		);
	}
	return (
		<span className={className}>
			{text.slice(0, shown)}
			{shown < text.length && <span className="animate-blink">▌</span>}
		</span>
	);
}

/** Celebration burst in the style's colours; the confetti code loads with the first one. */
export async function celebrate(intensity: "small" | "big" = "small") {
	const { default: confetti } = await import("canvas-confetti");
	const css = getComputedStyle(document.documentElement);
	const colors = ["--s-accent", "--s-pop", "--s-sun", "--s-bot", "--s-good"].map((v) => css.getPropertyValue(v).trim()).filter(Boolean);
	const shapes: confetti.Shape[] = document.documentElement.dataset.style === "retro" ? ["square"] : ["circle", "square"];
	const base = { colors, shapes, disableForReducedMotion: true, zIndex: 60 };
	if (intensity === "small") {
		void confetti({ ...base, particleCount: 60, spread: 70, origin: { y: 0.7 }, scalar: 0.9 });
		return;
	}
	const end = Date.now() + 900;
	const frame = () => {
		void confetti({ ...base, particleCount: 6, angle: 60, spread: 60, origin: { x: 0, y: 0.75 } });
		void confetti({ ...base, particleCount: 6, angle: 120, spread: 60, origin: { x: 1, y: 0.75 } });
		if (Date.now() < end) requestAnimationFrame(frame);
	};
	frame();
}

/**
 * Fixed overlays render at the end of the body. Any ancestor with a filter, backdrop-filter, transform,
 * perspective or contain (a frosted header, a glowing card) becomes the containing block of its fixed
 * descendants, so an overlay left in place is positioned against that ancestor instead of the screen.
 */
export function Overlay({ children }: { children: ReactNode }) {
	return createPortal(children, document.body);
}

export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
	const spec = useStyle();
	const t = useT();
	useEffect(() => {
		if (!open) return;
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [open, onClose]);
	return (
		<Overlay>
			<AnimatePresence>
				{open && (
					<motion.div
						className="fixed inset-0 z-50 grid items-end sm:place-items-center"
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
					>
						<button type="button" aria-label={t.common.close} className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
						<motion.div
							role="dialog"
							aria-modal="true"
							aria-label={title}
							className="card relative max-h-[90dvh] w-full overflow-y-auto p-6 sm:max-w-lg"
							data-title={title}
							initial={{ y: 80, opacity: 0 }}
							animate={{ y: 0, opacity: 1 }}
							exit={{ y: 80, opacity: 0 }}
							transition={spec.motion.enter}
						>
							{children}
						</motion.div>
					</motion.div>
				)}
			</AnimatePresence>
		</Overlay>
	);
}

export function Toast({ message }: { message: string | null }) {
	return (
		<Overlay>
			<div className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4">
				<AnimatePresence>
					{message && (
						<motion.div
							className="card px-5 py-3 font-semibold"
							initial={{ y: -30, opacity: 0 }}
							animate={{ y: 0, opacity: 1 }}
							exit={{ y: -30, opacity: 0 }}
							role="status"
						>
							{message}
						</motion.div>
					)}
				</AnimatePresence>
			</div>
		</Overlay>
	);
}

/** A toast message that clears itself: `const [message, flash] = useFlash()`, then `<Toast message={message} />`. */
export function useFlash(ms = 3000): [string | null, (message: string) => void] {
	const [message, setMessage] = useState<string | null>(null);
	useEffect(() => {
		if (!message) return;
		const timer = window.setTimeout(() => setMessage(null), ms);
		return () => window.clearTimeout(timer);
	}, [message, ms]);
	return [message, setMessage];
}
