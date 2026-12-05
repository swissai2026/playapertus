import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { useStyle } from "../../styles/StyleProvider";
import { Avatar } from "../../ui/Avatar";
import { cx } from "../../ui/core";
import { OptionKey } from "../kit";

/** The fixed cast of every example round. */
export const CAST = {
	lea: { id: "example-lea", name: "Lea" },
	marco: { id: "example-marco", name: "Marco" },
	nina: { id: "example-nina", name: "Nina" },
};

export type Member = (typeof CAST)[keyof typeof CAST];

const TICK_MS = 1250;

/**
 * The step a scripted round is on: it advances every tick, holds the last
 * step for one more, then starts over. Reduced motion stays on the last step.
 */
export function useScript(steps: number): number {
	const reduced = useReducedMotion();
	const [tick, setTick] = useState(0);
	useEffect(() => {
		if (reduced) return;
		const timer = window.setInterval(() => setTick((n) => (n + 1) % (steps + 1)), TICK_MS);
		return () => window.clearInterval(timer);
	}, [reduced, steps]);
	return reduced ? steps - 1 : Math.min(tick, steps - 1);
}

/** Takes its place from the start and fades in once the script reaches `at`. */
export function Show({ at, step, className, children }: { at: number; step: number; className?: string; children: ReactNode }) {
	const spec = useStyle();
	const on = step >= at;
	return (
		<motion.div
			className={className}
			initial={false}
			animate={{ opacity: on ? 1 : 0, y: on ? 0 : spec.motion.distance / 2 }}
			transition={spec.motion.enter}
		>
			{children}
		</motion.div>
	);
}

/** An avatar that drops in at `at`, staggered by `order`. */
export function Pop({
	member,
	at,
	step,
	order = 0,
	size = 22,
}: {
	member: Member;
	at: number;
	step: number;
	order?: number;
	size?: number;
}) {
	const spec = useStyle();
	const on = step >= at;
	return (
		<motion.span
			className="inline-flex"
			initial={false}
			animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0, y: on ? 0 : -16 }}
			transition={{ ...spec.motion.snap, delay: on ? order * 0.15 : 0 }}
		>
			<Avatar id={member.id} name={member.name} size={size} />
		</motion.span>
	);
}

export function Who({ member }: { member: Member }) {
	return (
		<span className="flex items-center gap-1.5 text-xs">
			<Avatar id={member.id} name={member.name} size={20} /> {member.name}
		</span>
	);
}

/** A lettered answer with a line below for its author and a stack of voters beside it. */
export function OptionRow({
	letter,
	text,
	at,
	step,
	tone,
	tag,
	voters,
	votesAt,
}: {
	letter: string;
	text: string;
	at: number;
	step: number;
	tone?: "bot" | "good";
	tag: ReactNode;
	voters: Member[];
	votesAt: number;
}) {
	return (
		<Show at={at} step={step}>
			<div
				className={cx(
					"card flex items-start gap-3 p-2.5 transition-colors duration-500",
					tone === "bot" && "bg-bot text-on-bot",
					tone === "good" && "bg-good text-on-good",
				)}
			>
				<OptionKey letter={letter} />
				<div className="min-w-0 flex-1">
					<p className="break-words text-sm leading-snug">{text}</p>
					<div className="mt-1 flex h-6 items-center gap-2">
						<div className="min-w-0 flex-1">{tag}</div>
						<span className="flex shrink-0 -space-x-1.5">
							{voters.map((m, i) => (
								<Pop key={m.id} member={m} at={votesAt} step={step} order={i} />
							))}
						</span>
					</div>
				</div>
			</div>
		</Show>
	);
}
