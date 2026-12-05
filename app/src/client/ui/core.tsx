import { AnimatePresence, type HTMLMotionProps, motion } from "motion/react";
import {
	type ButtonHTMLAttributes,
	forwardRef,
	type InputHTMLAttributes,
	type ReactNode,
	type TextareaHTMLAttributes,
	useLayoutEffect,
	useMemo,
	useRef,
} from "react";
import { type Cue, sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";

/** Separator between facts on one line. The space before it does not break, so a line never starts with the dot. */
export const DOT = "\u00a0· ";

export function cx(...parts: (string | false | null | undefined)[]): string {
	return parts.filter(Boolean).join(" ");
}

type ButtonVariant = "primary" | "pop" | "plain" | "ghost";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: ButtonVariant;
	size?: "sm" | "md" | "lg" | "xl";
	cue?: Cue | null;
}

const SIZES = { sm: "text-sm", md: "text-base", lg: "text-xl", xl: "text-xl sm:text-2xl tv:text-4xl" };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
	{ variant = "primary", size = "md", cue = "tap", className, onClick, ...rest },
	ref,
) {
	return (
		<button
			ref={ref}
			type="button"
			className={cx("btn", `btn-${variant}`, SIZES[size], className)}
			onClick={(e) => {
				if (cue) sound.play(cue);
				onClick?.(e);
			}}
			{...rest}
		/>
	);
});

/** A stable small rotation per key, so tilted styles don't jitter on re-render. */
function tiltFor(key: string, max: number): number {
	if (!max) return 0;
	let h = 0;
	for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) | 0;
	return ((Math.abs(h) % 1000) / 1000 - 0.5) * 2 * max;
}

export interface CardProps extends Omit<HTMLMotionProps<"div">, "title"> {
	/** Seeds the tilt in hand-drawn styles; also used as a key hint. */
	tiltKey?: string;
	/** Retro style draws this into the frame. */
	title?: string;
	delay?: number;
	children?: ReactNode;
}

export function Card({ tiltKey, title, delay = 0, className, style, children, ...rest }: CardProps) {
	const spec = useStyle();
	const rotate = useMemo(() => tiltFor(tiltKey ?? title ?? "", spec.motion.tilt), [tiltKey, title, spec.motion.tilt]);
	return (
		<motion.div
			className={cx("card", className)}
			data-title={title}
			initial={{ opacity: 0, y: spec.motion.distance, rotate: rotate * 2 }}
			animate={{ opacity: 1, y: 0, rotate }}
			exit={{ opacity: 0, y: -spec.motion.distance / 2 }}
			transition={{ ...spec.motion.enter, delay }}
			style={style}
			{...rest}
		>
			{children}
		</motion.div>
	);
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
	return <div className={cx("label", className)}>{children}</div>;
}

/** A region that scrolls sideways on narrow screens; focusable, so keyboards can scroll it too. */
export function ScrollX({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
	return (
		// biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region must be focusable to scroll by keyboard.
		<section tabIndex={0} aria-label={label} className={cx("overflow-x-auto", className)}>
			{children}
		</section>
	);
}

/** Most a TV view grows its content to fill the screen; past this, text gets cartoonish. */
const MAX_FIT = 1.6;

/**
 * Scales its content so it fills the box height: down when it overflows, up (to MAX_FIT) when it leaves room.
 * To scale up it lays the content out on a narrower width, so the scaled result still spans the box exactly.
 * The clip keeps a margin around the box, so glows and shadows of the content fade out instead of ending in a hard edge.
 * With `grow` off it only ever shrinks: a list that fits stays at its own size.
 */
export function FitHeight({ className, children, grow = true }: { className?: string; children: ReactNode; grow?: boolean }) {
	const outer = useRef<HTMLDivElement>(null);
	const inner = useRef<HTMLDivElement>(null);
	useLayoutEffect(() => {
		const box = outer.current;
		const content = inner.current;
		if (!box || !content) return;
		let current = 0;
		const measure = () => {
			const width = box.clientWidth;
			const height = box.clientHeight;
			if (!width || !height) return;
			const heightAt = (s: number) => {
				content.style.width = `${width / Math.max(1, s)}px`;
				return content.offsetHeight;
			};
			let scale = 1;
			const natural = heightAt(1);
			if (natural > height) scale = height / natural;
			else if (grow) {
				let lo = 1;
				let hi = MAX_FIT;
				for (let i = 0; i < 6; i++) {
					const mid = (lo + hi) / 2;
					if (heightAt(mid) * mid <= height) lo = mid;
					else hi = mid;
				}
				scale = Math.floor(lo * 100) / 100;
			}
			content.style.width = `${width / Math.max(1, scale)}px`;
			// Writing the same values again would retrigger the observer for nothing.
			if (Math.abs(scale - current) < 0.01) return;
			current = scale;
			content.style.transform = scale === 1 ? "" : `scale(${scale})`;
			content.style.transformOrigin = scale > 1 ? "top left" : "top center";
		};
		const observer = new ResizeObserver(measure);
		observer.observe(box);
		observer.observe(content);
		measure();
		return () => observer.disconnect();
	}, [grow]);
	return (
		<div ref={outer} className={cx("overflow-clip [overflow-clip-margin:2.5rem]", className)}>
			<div ref={inner}>{children}</div>
		</div>
	);
}

export function Chip({
	children,
	className,
	tone,
}: {
	children: ReactNode;
	className?: string;
	tone?: "accent" | "pop" | "bot" | "good" | "bad";
}) {
	const tones = {
		accent: "bg-accent text-on-accent",
		pop: "bg-pop text-on-pop",
		bot: "bg-bot text-on-bot",
		good: "bg-good text-on-good",
		bad: "bg-bad text-on-bad",
	};
	return <span className={cx("chip", tone && tones[tone], className)}>{children}</span>;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
	return <input ref={ref} className={cx("field", className)} {...rest} />;
});

export interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
	/** Classes for the box around the text area and its character count. */
	wrapperClassName?: string;
	value: string;
	maxLength: number;
}

/** A text box with a countdown of characters left. One row keeps the count beside the text instead of under it. */
export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
	{ className, wrapperClassName, value, maxLength, rows, ...rest },
	ref,
) {
	const left = maxLength - value.length;
	const single = rows === 1;
	return (
		<div className={cx("relative", wrapperClassName)}>
			<textarea
				ref={ref}
				className={cx("field resize-none text-lg", single ? "pr-12" : "min-h-28 pb-7", className)}
				value={value}
				maxLength={maxLength}
				rows={rows}
				{...rest}
			/>
			<span
				className={cx(
					"absolute right-3 font-mono text-xs",
					single ? "top-1/2 -translate-y-1/2" : "bottom-2",
					left < 15 ? "text-bad" : "text-muted",
				)}
			>
				{left}
			</span>
		</div>
	);
});

/** Swap children with a style-aware transition when `id` changes. */
export function Swap({ id, children, className }: { id: string | number; children: ReactNode; className?: string }) {
	const spec = useStyle();
	return (
		<AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo(0, 0)}>
			<motion.div
				key={id}
				className={className}
				data-swap={id}
				initial={{ opacity: 0, x: spec.motion.distance }}
				animate={{ opacity: 1, x: 0 }}
				exit={{ opacity: 0, x: -spec.motion.distance }}
				transition={spec.motion.enter}
			>
				{children}
			</motion.div>
		</AnimatePresence>
	);
}

export function Spinner({ className }: { className?: string }) {
	return (
		<span className={cx("inline-flex gap-1", className)} aria-hidden>
			{[0, 1, 2].map((i) => (
				<motion.span
					key={i}
					className="size-2 rounded-full bg-current"
					animate={{ y: [0, -6, 0], opacity: [0.4, 1, 0.4] }}
					transition={{ duration: 0.9, repeat: Number.POSITIVE_INFINITY, delay: i * 0.15 }}
				/>
			))}
		</span>
	);
}

export function Segmented<T extends string>({
	options,
	value,
	onChange,
	label,
	className,
}: {
	options: { value: T; label: ReactNode }[];
	value: T;
	onChange: (value: T) => void;
	label: string;
	className?: string;
}) {
	return (
		<fieldset aria-label={label} className={cx("flex flex-wrap gap-2", className)}>
			{options.map((o) => (
				<button
					key={o.value}
					type="button"
					aria-pressed={o.value === value}
					onClick={() => {
						sound.play("tap");
						onChange(o.value);
					}}
					className={cx("chip min-h-11 cursor-pointer", o.value === value && "bg-ink text-bg")}
				>
					{o.label}
				</button>
			))}
		</fieldset>
	);
}

/** Several of a few options can be on at once. */
export function MultiSelect<T extends string>({
	options,
	value,
	onChange,
	label,
}: {
	options: { value: T; label: ReactNode }[];
	value: T[];
	onChange: (value: T[]) => void;
	label: string;
}) {
	return (
		<fieldset aria-label={label} className="flex flex-wrap gap-2">
			{options.map((o) => {
				const on = value.includes(o.value);
				return (
					<button
						key={o.value}
						type="button"
						aria-pressed={on}
						onClick={() => {
							sound.play("tap");
							onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value]);
						}}
						className={cx("chip min-h-11 cursor-pointer", on && "bg-ink text-bg")}
					>
						{o.label}
					</button>
				);
			})}
		</fieldset>
	);
}

export function Toggle({
	checked,
	onChange,
	label,
	help,
}: {
	checked: boolean;
	onChange: (v: boolean) => void;
	label: ReactNode;
	help?: ReactNode;
}) {
	return (
		<label className="flex cursor-pointer items-start gap-3">
			<button
				type="button"
				role="switch"
				aria-checked={checked}
				onClick={() => {
					sound.play(checked ? "leave" : "join");
					onChange(!checked);
				}}
				className={cx(
					"relative mt-0.5 h-7 w-12 shrink-0 rounded-pill border-2 border-ink transition-colors",
					checked ? "bg-good" : "bg-raised",
				)}
			>
				<motion.span
					layout
					className="absolute top-0.5 size-5 rounded-pill bg-ink"
					style={{ left: checked ? "calc(100% - 1.5rem)" : "0.125rem" }}
				/>
			</button>
			<span>
				<span className="font-semibold">{label}</span>
				{help && <span className="mt-1 block text-muted text-sm">{help}</span>}
			</span>
		</label>
	);
}
