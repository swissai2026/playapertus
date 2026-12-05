import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { BOARD_MS, type Board, type PlayerView, type RoomView } from "../../shared/protocol";
import { useT } from "../i18n";
import type { PartyHandle } from "../lib/party";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Card, Chip, cx } from "../ui/core";
import { CountUp } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { type GameStage, RoundBar } from "./kit";
import { beforeOrder, type Callout, callouts, type Entry, entries, neighbours, STREAK_CALL } from "./ranking";

/**
 * The moments of a scoreboard, at full speed: the standings as they were, then the round's points land and
 * count up, then the rows re-sort, then the headlines. The rest of the phase lets the new order sink in.
 */
const BEATS = { gain: 500, sort: 1700, call: 2700 } as const;
type Beat = 0 | 1 | 2 | 3;

/** The short scoreboard between two rounds: points count up, rows re-sort, the biggest move gets a callout. */
export function Scoreboard({
	room,
	stage,
	board,
	party,
	screen,
	me,
}: {
	room: RoomView;
	stage: GameStage;
	board: Board;
	party: PartyHandle;
	screen: boolean;
	me: PlayerView | null;
}) {
	const t = useT();
	const reduced = useReducedMotion() ?? false;
	const after = useMemo(() => entries(room.players, board, t.party.apertus), [room.players, board, t.party.apertus]);
	const marks = useMemo(() => callouts(after), [after]);
	const beat = useBeats(after, marks, stage.duration, reduced);

	const rows = beat >= 2 ? after : beforeOrder(after);
	const max = Math.max(1, ...after.map((r) => r.score));
	const mine = after.find((r) => r.id === me?.id) ?? null;
	const name = (id: string) => after.find((r) => r.id === id)?.name ?? "";
	const lines = marks.map((m) => calloutText(m, name, t));
	const announce = [mine && t.party.board.announce(mine.place, mine.was, mine.score), ...lines].filter(Boolean).join(" ");

	return (
		<section aria-labelledby="board-title">
			<RoundBar stage={stage} party={party} me={me} title={<span id="board-title">{t.party.board.title}</span>} />
			<p role="status" className="sr-only">
				{beat >= 2 ? announce : ""}
			</p>
			<div className={cx("space-y-4", screen && "space-y-6")}>
				{mine && !screen && <Hero mine={mine} rows={after} beat={beat} />}
				<Callouts marks={marks} lines={lines} shown={beat >= 3} screen={screen} />
				<Card className={cx("p-2 sm:p-4", screen && "p-6")} title="SCORES" tiltKey="board">
					<ol className={cx("space-y-1", screen && "space-y-2")}>
						{rows.map((r) => (
							<Row key={r.id} entry={r} beat={beat} max={max} mine={r.id === me?.id} screen={screen} reduced={reduced} />
						))}
					</ol>
				</Card>
			</div>
		</section>
	);
}

/** Steps through the beats on the game's clock: a server that runs its timers faster gets a faster scoreboard. */
function useBeats(rows: Entry[], marks: Callout[], duration: number | null, reduced: boolean): Beat {
	const [beat, setBeat] = useState<Beat>(reduced ? 3 : 0);
	const pace = Math.min(1, Math.max(0.15, (duration ?? BOARD_MS) / BOARD_MS));
	const gained = rows.some((r) => r.gain > 0);
	const climbed = rows.some((r) => r.place < r.was);
	const streak = marks.find((m) => m.kind === "streak")?.n ?? 0;
	useEffect(() => {
		if (reduced) return;
		const at = (ms: number, next: Beat, cue: () => void) =>
			window.setTimeout(() => {
				setBeat(next);
				cue();
			}, ms * pace);
		const timers = [
			at(BEATS.gain, 1, () => gained && sound.play("point")),
			at(BEATS.sort, 2, () => climbed && sound.play("overtake")),
			// A longer run rings higher.
			at(BEATS.call, 3, () => streak && sound.play("streak", Math.min(7, streak - STREAK_CALL) * 2)),
		];
		return () => {
			for (const id of timers) window.clearTimeout(id);
		};
	}, [pace, gained, climbed, streak, reduced]);
	return beat;
}

function calloutText(m: Callout, name: (id: string) => string, t: ReturnType<typeof useT>): string {
	switch (m.kind) {
		case "lead":
			return t.party.board.lead(name(m.id));
		case "pass":
			return t.party.board.pass(name(m.id), name(m.other));
		case "jump":
			return t.party.board.jump(name(m.id), m.from, m.to);
		case "streak":
			return t.party.board.streakCall(name(m.id), m.n);
		case "best":
			return t.party.board.best(name(m.id), m.gain);
	}
}

/** The round's headlines. Their space is kept from the start, so the board does not jump when they land. */
function Callouts({ marks, lines, shown, screen }: { marks: Callout[]; lines: string[]; shown: boolean; screen: boolean }) {
	const spec = useStyle();
	if (marks.length === 0) return null;
	return (
		<div className={cx("flex flex-col items-center gap-2", screen && "gap-3")} aria-hidden>
			{marks.map((m, i) => (
				<motion.div
					key={m.kind}
					className={cx(
						"flex max-w-full items-center rounded-control text-center font-bold shadow-control",
						m.kind === "streak" ? "bg-pop text-on-pop" : "bg-sun text-on-sun",
						screen ? "gap-4 px-8 py-3 text-4xl" : "gap-2 px-4 py-2 text-lg",
					)}
					initial={false}
					animate={
						shown
							? { opacity: 1, y: 0, scale: 1, rotate: spec.motion.tilt ? (i % 2 ? 1 : -1) * spec.motion.tilt : 0 }
							: { opacity: 0, y: spec.motion.distance / 2, scale: 0.85, rotate: 0 }
					}
					transition={{ ...spec.motion.snap, delay: shown ? i * 0.3 : 0 }}
				>
					<Icon name={m.kind === "streak" ? "fire" : "star"} className={cx("shrink-0", screen ? "size-9" : "size-5")} />
					<span className="text-balance">{lines[i]}</span>
				</motion.div>
			))}
		</div>
	);
}

/** On a phone: your place, what the round gave you, and who is just ahead and just behind. */
function Hero({ mine, rows, beat }: { mine: Entry; rows: Entry[]; beat: Beat }) {
	const t = useT();
	const spec = useStyle();
	const sorted = beat >= 2;
	const { above, below } = neighbours(rows, mine.id);
	return (
		<Card className="p-4" title="YOU" tiltKey="hero">
			<div className="flex items-start gap-3">
				<div className="min-w-0 flex-1">
					<div className="display text-balance text-3xl leading-tight">{t.party.board.youAre(sorted ? mine.place : mine.was)}</div>
					<Move shift={sorted ? mine.was - mine.place : 0} className="mt-1" />
				</div>
				<div className="flex shrink-0 flex-col items-end gap-1">
					<span className="display text-3xl leading-none">
						<CountUp value={beat >= 1 ? mine.score : mine.before} />
					</span>
					{mine.gain > 0 && (
						<motion.span
							className="chip bg-sun font-bold text-on-sun"
							initial={false}
							animate={beat >= 1 ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
							transition={spec.motion.snap}
						>
							<span aria-hidden>{t.party.points(mine.gain)}</span>
							<span className="sr-only">{t.party.board.gained(mine.gain)}</span>
						</motion.span>
					)}
				</div>
			</div>
			{(above || below) && (
				<motion.ul
					className="mt-3 space-y-1.5 border-line/40 border-t pt-3"
					initial={false}
					animate={{ opacity: sorted ? 1 : 0 }}
					transition={{ duration: 0.3 }}
				>
					{above && (
						<li className="flex items-center gap-2">
							<Avatar id={above.id} name={above.name} size={24} bot={above.bot} />
							<span className="min-w-0 truncate">{t.party.board.behind(above.score - mine.score, above.name)}</span>
						</li>
					)}
					{below && (
						<li className="flex items-center gap-2 text-muted">
							<Avatar id={below.id} name={below.name} size={24} bot={below.bot} />
							<span className="min-w-0 truncate">
								{above
									? t.party.board.ahead(mine.score - below.score, below.name)
									: t.party.board.leadBy(mine.score - below.score, below.name)}
							</span>
						</li>
					)}
				</motion.ul>
			)}
		</Card>
	);
}

/** Places won or lost in the round: an arrow, a word and a number, never colour alone. */
function Move({
	shift,
	className,
	compact = false,
	screen = false,
}: {
	shift: number;
	className?: string;
	compact?: boolean;
	screen?: boolean;
}) {
	const t = useT();
	if (shift === 0) return compact ? null : <div className={cx("text-muted text-sm", className)}>{t.party.board.same}</div>;
	const label = shift > 0 ? t.party.board.up(shift) : t.party.board.down(-shift);
	return (
		<div
			className={cx(
				"flex items-center gap-0.5 font-bold",
				screen ? "text-3xl" : "text-sm",
				shift > 0 ? "text-accent-ink" : "text-muted",
				className,
			)}
		>
			<Icon name="up" className={cx("shrink-0", screen ? "size-8" : "size-4", shift < 0 && "rotate-180")} strokeWidth={3} />
			{compact ? (
				<>
					<span aria-hidden>{Math.abs(shift)}</span>
					<span className="sr-only">{label}</span>
				</>
			) : (
				label
			)}
		</div>
	);
}

function Row({
	entry: r,
	beat,
	max,
	mine,
	screen,
	reduced,
}: {
	entry: Entry;
	beat: Beat;
	max: number;
	mine: boolean;
	screen: boolean;
	reduced: boolean;
}) {
	const t = useT();
	const spec = useStyle();
	const score = beat >= 1 ? r.score : r.before;
	const sorted = beat >= 2;
	const markers = (
		<>
			{r.streak >= 2 && <Streak n={r.streak} screen={screen} />}
			{sorted && <Move shift={r.was - r.place} compact screen={screen} className="shrink-0" />}
		</>
	);
	const gain = r.gain > 0 && (
		<motion.span
			className={cx("chip bg-sun font-bold text-on-sun", screen ? "px-4 py-1 text-3xl" : "px-1.5 py-0 text-xs")}
			initial={false}
			animate={beat >= 1 ? { scale: 1, opacity: 1, rotate: 0 } : { scale: 0, opacity: 0, rotate: spec.motion.tilt ? -12 : 0 }}
			transition={spec.motion.snap}
		>
			<span aria-hidden>{t.party.points(r.gain)}</span>
			<span className="sr-only">{t.party.board.gained(r.gain)}</span>
		</motion.span>
	);
	return (
		<motion.li
			layout={reduced ? false : "position"}
			transition={{ layout: spec.motion.enter }}
			className={cx(
				"flex items-center rounded-control",
				screen ? "gap-5 px-4 py-2" : "gap-2.5 px-2 py-1.5",
				mine && "bg-raised ring-2 ring-accent",
			)}
		>
			<span className={cx("display shrink-0 text-right", screen ? "w-14 text-5xl" : "w-6 text-2xl")}>{sorted ? r.place : r.was}</span>
			<Avatar id={r.id} name={r.name} size={screen ? 64 : 36} bot={r.bot} />
			{/* A phone keeps the name line for the name; the markers ride beside the bar. */}
			<div className="min-w-0 flex-1">
				<div className={cx("flex min-w-0 items-center", screen ? "gap-3" : "gap-1.5")}>
					<span className={cx("min-w-0 truncate font-bold", screen && "text-3xl")}>{r.name}</span>
					{mine && <Chip className="shrink-0">{t.party.you}</Chip>}
					{screen && markers}
				</div>
				<div className={cx("flex items-center", screen ? "mt-1" : "mt-0.5 h-5 gap-1.5")}>
					<div className={cx("min-w-8 flex-1 rounded-pill bg-raised", screen ? "h-3.5" : "h-2", mine && "bg-surface")}>
						<motion.div
							className={cx("h-full rounded-pill", r.bot ? "bg-bot" : "bg-accent")}
							initial={false}
							animate={{ width: `${Math.max(2, (score / max) * 100)}%` }}
							transition={reduced ? { duration: 0 } : { duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }}
						/>
					</div>
					{!screen && markers}
				</div>
			</div>
			{screen ? (
				<>
					<span className="flex w-28 shrink-0 justify-end">{gain}</span>
					<span className="display min-w-32 shrink-0 whitespace-nowrap text-right text-5xl">
						<CountUp value={score} />
					</span>
				</>
			) : (
				<span className="flex min-w-14 shrink-0 flex-col items-end">
					<span className="display whitespace-nowrap text-2xl leading-tight">
						<CountUp value={score} />
					</span>
					{gain}
				</span>
			)}
		</motion.li>
	);
}

/** Good rounds in a row: a flame and the count, named for screen readers. */
export function Streak({ n, screen = false }: { n: number; screen?: boolean }) {
	const t = useT();
	return (
		<span
			className={cx(
				"chip inline-flex shrink-0 items-center bg-pop font-bold text-on-pop",
				screen ? "gap-1 px-3 text-2xl" : "gap-0.5 px-1.5 py-0 text-xs",
			)}
			role="img"
			aria-label={t.party.board.streak(n)}
			title={t.party.board.streak(n)}
		>
			<Icon name="fire" className={screen ? "size-7" : "size-3.5"} />
			{n}
		</span>
	);
}
