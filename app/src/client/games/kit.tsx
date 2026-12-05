import { AnimatePresence, motion } from "motion/react";
import { createContext, type ReactNode, type RefObject, useContext, useEffect, useRef, useState } from "react";
import { FLAG_NOTE_MAX, FLAG_REASONS, type FlagReason } from "../../shared/evidence";
import type { GameId } from "../../shared/games";
import { modelLabel } from "../../shared/models";
import type { PlayerView, Reaction, RoomView, StageView } from "../../shared/protocol";
import { REACTIONS, skipToken } from "../../shared/protocol";
import { useT } from "../i18n";
import { type PartyHandle, type ReactionFeed, useReactions } from "../lib/party";
import { getSettings, updateSettings, useSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Button, Chip, cx, Input, TextArea } from "../ui/core";
import { Overlay, Sheet, Timer } from "../ui/feedback";
import { ApertusMark, Icon, type IconName } from "../ui/icons";
import { HowToPlay } from "./HowTo";

/** True beneath the big-screen layout, where avatars and bubbles are drawn larger. */
export const ScreenContext = createContext(false);

function useScreen(): boolean {
	return useContext(ScreenContext);
}

export type GameStage = Extract<StageView, { kind: "game" }>;

/** What every game view receives. */
export interface GameViewProps<V> {
	view: V;
	room: RoomView;
	stage: GameStage;
	party: PartyHandle;
	/** Rendered on the shared big screen rather than a phone. */
	screen: boolean;
	me: PlayerView | null;
}

/** Overlapping avatars of the given players; `drop` makes them fall in one by one. */
export function AvatarStack({
	room,
	ids,
	size = 28,
	drop = false,
	className,
}: {
	room: RoomView;
	ids: string[];
	size?: number;
	drop?: boolean;
	className?: string;
}) {
	const spec = useStyle();
	return (
		<span className={cx("flex -space-x-2", className)}>
			{ids.map((id, i) => (
				<motion.span
					key={id}
					initial={drop ? { scale: 0, y: -30 } : false}
					animate={{ scale: 1, y: 0 }}
					transition={{ ...spec.motion.snap, delay: 0.3 + i * 0.12 }}
				>
					<Avatar id={id} name={playerById(room, id)?.name ?? "?"} size={size} />
				</motion.span>
			))}
		</span>
	);
}

export function playerById(room: RoomView, id: string): PlayerView | undefined {
	return room.players.find((p) => p.id === id);
}

/** Round counter, phase title, timer and the host's skip button. */
export function RoundBar({ stage, party, title, me }: { stage: GameStage; party: PartyHandle; title?: ReactNode; me: PlayerView | null }) {
	const t = useT();
	const [rules, setRules] = useState(false);
	return (
		<div className="mb-4 short:mb-2">
			<div className="flex items-center gap-2">
				{me && (
					<>
						<button
							type="button"
							className="btn btn-ghost -ml-2 size-11 shrink-0 p-0"
							aria-label={t.howTo.info}
							onClick={() => setRules(true)}
						>
							<Icon name="info" />
						</button>
						<Sheet open={rules} onClose={() => setRules(false)}>
							<HowToPlay game={stage.game} />
						</Sheet>
					</>
				)}
				<div className="label min-w-0 flex-1 truncate">{t.party.round(stage.round, stage.rounds)}</div>
				{me?.host && (
					<Button
						variant="ghost"
						size="sm"
						className="shrink-0"
						onClick={() => party.send({ t: "skip", at: skipToken(stage.round, stage.phase) })}
					>
						<span className="max-sm:sr-only">{t.party.skip}</span> <Icon name="skip" className="size-4" />
					</Button>
				)}
				<span className="shrink-0">
					<Timer deadline={stage.deadline} skew={party.skew} total={stage.duration ?? 1} />
				</span>
			</div>
			{title && <h2 className="mt-1 text-balance text-3xl sm:text-4xl screen:text-6xl">{title}</h2>}
		</div>
	);
}

/** Row of avatars that tick off as players finish. */
export function Progress({ room, done, ids }: { room: RoomView; done: string[]; ids?: string[] }) {
	const t = useT();
	const screen = useScreen();
	const players = room.players.filter((p) => (ids ? ids.includes(p.id) : p.connected));
	return (
		<div className={cx("flex flex-wrap items-center gap-2", screen && "gap-3")}>
			{players.map((p) => {
				const finished = done.includes(p.id);
				return (
					<motion.div key={p.id} className="relative" animate={finished ? { y: [0, -10, 0] } : {}} transition={{ duration: 0.4 }}>
						<Avatar id={p.id} name={p.name} size={screen ? 56 : 36} dim={!finished} />
						<AnimatePresence>
							{finished && (
								<motion.span
									className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-good text-[10px] text-on-good screen:size-6"
									initial={{ scale: 0 }}
									animate={{ scale: 1 }}
									exit={{ scale: 0 }}
								>
									<Icon name="check" className="size-3" strokeWidth={3.5} />
								</motion.span>
							)}
						</AnimatePresence>
					</motion.div>
				);
			})}
			<span className="label ml-1 screen:text-xl">
				{t.party.everyoneIn(done.filter((id) => players.some((p) => p.id === id)).length, players.length)}
			</span>
		</div>
	);
}

export function Waiting({ children, title }: { children?: ReactNode; title?: ReactNode }) {
	const t = useT();
	return (
		<motion.div className="py-8 text-center short:py-3" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
			{title !== null && <div className="display text-3xl screen:text-5xl">{title ?? t.party.submitted}</div>}
			<p className="mt-2 flex items-center justify-center gap-2 text-lg text-muted screen:text-3xl">
				{children ?? t.party.waitingOthers} <TypingDots />
			</p>
		</motion.div>
	);
}

/** Each reaction is an icon on its own colour, the same in every style. Apertus reacts with its own mark. */
const REACTION_LOOK: Record<Reaction, { icon: IconName | "apertus"; bg: string; fg: string }> = {
	laugh: { icon: "laugh", bg: "bg-sun", fg: "text-on-sun" },
	wow: { icon: "wow", bg: "bg-pop", fg: "text-on-pop" },
	apertus: { icon: "apertus", bg: "bg-bot", fg: "text-on-bot" },
	heart: { icon: "heart", bg: "bg-bad", fg: "text-on-bad" },
	fire: { icon: "fire", bg: "bg-accent", fg: "text-on-accent" },
};

export function ReactionBadge({ reaction, size = "md" }: { reaction: Reaction; size?: "md" | "lg" }) {
	const look = REACTION_LOOK[reaction];
	return (
		<span className={cx("grid place-items-center rounded-pill", look.bg, look.fg, size === "lg" ? "size-14" : "size-11")}>
			{look.icon === "apertus" ? (
				<ApertusMark className={size === "lg" ? "w-9" : "w-7"} />
			) : (
				<Icon name={look.icon} className={size === "lg" ? "size-8" : "size-6"} />
			)}
		</span>
	);
}

export function ReactionBar({ party }: { party: PartyHandle }) {
	const t = useT();
	return (
		<div className="flex justify-center gap-2 short:flex-col short:gap-1" role="toolbar" aria-label={t.party.react}>
			{REACTIONS.map((r) => (
				<motion.button
					key={r}
					type="button"
					aria-label={t.reactions[r]}
					whileTap={{ scale: 1.5, rotate: -10 }}
					className="rounded-pill shadow-control"
					onClick={() => {
						sound.play("pop");
						navigator.vibrate?.(10);
						party.send({ t: "react", reaction: r });
					}}
				>
					<ReactionBadge reaction={r} />
				</motion.button>
			))}
		</div>
	);
}

/** True while a text field has focus on a touch device, when the on-screen keyboard covers half the screen. */
function useTyping(): boolean {
	const [typing, setTyping] = useState(false);
	useEffect(() => {
		const touch = window.matchMedia("(pointer: coarse)");
		const isField = (e: Event) => e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement;
		const focus = (e: Event) => setTyping(touch.matches && isField(e));
		const blur = () => setTyping(false);
		document.addEventListener("focusin", focus);
		document.addEventListener("focusout", blur);
		return () => {
			document.removeEventListener("focusin", focus);
			document.removeEventListener("focusout", blur);
		};
	}, []);
	return typing;
}

/**
 * Reactions pinned to the bottom of the phone, or to the right edge when it lies on its side
 * (the page then keeps `DOCK_CLEARANCE` free beside it). They step aside while the keyboard is up.
 */
export function ReactionDock({ party }: { party: PartyHandle }) {
	const typing = useTyping();
	if (typing) return null;
	return (
		<div className="sticky bottom-0 -mx-4 mt-6 border-line/40 border-t bg-surface/85 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:mx-0 short:fixed short:inset-y-0 short:right-0 short:z-30 short:m-0 short:flex short:w-16 short:items-center short:justify-center short:border-t-0 short:border-l short:p-0 short:pr-[env(safe-area-inset-right)]">
			<ReactionBar party={party} />
		</div>
	);
}

/** Page padding that keeps content clear of the reaction dock when it sits on the right edge. */
export const DOCK_CLEARANCE = "short:mr-16 short:max-w-none";

/** Floating emoji from everyone's reactions. */
export function ReactionLayer({ feed, room }: { feed: ReactionFeed; room: RoomView | null }) {
	const reactions = useReactions(feed);
	return (
		<Overlay>
			<div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden>
				<AnimatePresence>
					{reactions.map((r) => {
						const x = 8 + ((r.id * 37) % 84);
						const name = room?.players.find((p) => p.id === r.from)?.name;
						return (
							<motion.div
								key={r.id}
								className="absolute bottom-0 flex flex-col items-center"
								style={{ left: `${x}%` }}
								initial={{ y: 40, opacity: 0, scale: 0.5 }}
								animate={{ y: -420, opacity: [0, 1, 1, 0], scale: [0.5, 1.4, 1.2, 1], rotate: (r.id % 2 ? 1 : -1) * 15 }}
								exit={{ opacity: 0 }}
								transition={{ duration: 2.4, ease: "easeOut" }}
							>
								<ReactionBadge reaction={r.reaction} size="lg" />
								{name && <span className="chip mt-1 text-xs">{name}</span>}
							</motion.div>
						);
					})}
				</AnimatePresence>
			</div>
		</Overlay>
	);
}

/** Animated "+points" badge that chimes as it lands. */
export function PointsBadge({ points, delay = 0.6 }: { points: number; delay?: number }) {
	const t = useT();
	const spec = useStyle();
	if (!points) return null;
	return (
		<motion.span
			className="chip bg-sun font-bold text-on-sun"
			initial={{ scale: 0, rotate: -20 }}
			animate={{ scale: 1, rotate: spec.motion.tilt ? -4 : 0 }}
			transition={{ ...spec.motion.snap, delay }}
			onAnimationStart={() => window.setTimeout(() => sound.play("point"), delay * 1000)}
		>
			{t.party.points(points)}
		</motion.span>
	);
}

/** Which Apertus model spoke: a small chip, readable on any style. */
export function ModelTag({ model, className }: { model: string; className?: string }) {
	return (
		<Chip className={cx("gap-1.5 font-medium text-xs normal-case tracking-normal", className)}>
			<ApertusMark className="h-[0.75em]" />
			{modelLabel(model)}
		</Chip>
	);
}

/** Apertus as a character, with a speech bubble. */
export function ApertusSays({
	children,
	thinking = false,
	className,
	model,
}: {
	children?: ReactNode;
	thinking?: boolean;
	className?: string;
	model?: string;
}) {
	const t = useT();
	const screen = useScreen();
	return (
		<div className={cx("flex items-end gap-3", screen && "gap-5", className)}>
			<Avatar id="apertus" name={t.party.apertus} size={screen ? 84 : 52} bot />
			<motion.div
				className="card max-w-md px-4 py-3 screen:max-w-2xl screen:px-6 screen:py-4 screen:text-2xl"
				initial={{ opacity: 0, scale: 0.8, x: -10 }}
				animate={{ opacity: 1, scale: 1, x: 0 }}
			>
				<div className="label mb-1 flex items-baseline gap-2 text-bot">
					{t.party.apertus}
					{model && <ModelTag model={model} />}
				</div>
				{thinking ? <span className="text-muted">{t.party.apertusThinking}</span> : children}
			</motion.div>
		</div>
	);
}

/**
 * On a phone lying on its side the prompt fills the screen and the answer box sits below it.
 * Bring the form into view when it appears and again whenever the on-screen keyboard changes the visible
 * height, since iOS neither honours autofocus nor scrolls a focused field clear of the keyboard.
 */
function useFormInView(ref: RefObject<HTMLFormElement | null>) {
	useEffect(() => {
		const short = window.matchMedia("(max-height: 30rem)");
		const show = () => {
			if (short.matches) ref.current?.scrollIntoView({ block: "end", behavior: "smooth" });
		};
		const timer = window.setTimeout(show, 350);
		const viewport = window.visualViewport;
		viewport?.addEventListener("resize", show);
		return () => {
			window.clearTimeout(timer);
			viewport?.removeEventListener("resize", show);
		};
	}, [ref]);
}

/** Free-text answer box: Enter sends, Shift+Enter breaks the line. */
export function AnswerForm({
	placeholder,
	maxLength,
	onSend,
	error,
}: {
	placeholder: string;
	maxLength: number;
	onSend: (text: string) => void;
	/** Shown above the box, e.g. why the last answer was refused. */
	error?: ReactNode;
}) {
	const t = useT();
	const [text, setText] = useState("");
	const form = useRef<HTMLFormElement>(null);
	useFormInView(form);
	const send = () => {
		const value = text.trim();
		if (!value) return;
		onSend(value);
		sound.play("locked");
	};
	return (
		<form
			ref={form}
			className="scroll-mb-3 space-y-3 short:flex short:flex-wrap short:items-end short:gap-3 short:space-y-0"
			onSubmit={(e) => {
				e.preventDefault();
				send();
			}}
		>
			{error && (
				<p role="alert" className="font-bold text-bad short:w-full">
					{error}
				</p>
			)}
			<TextArea
				className="short:min-h-16"
				wrapperClassName="short:min-w-0 short:flex-1"
				autoFocus
				// A word or two fits one row; sentences get room to wrap.
				rows={maxLength <= 40 ? 1 : undefined}
				value={text}
				maxLength={maxLength}
				placeholder={placeholder}
				onChange={(e) => setText(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Enter" && !e.shiftKey) {
						e.preventDefault();
						send();
					}
				}}
			/>
			<Button type="submit" size="lg" className="w-full short:w-auto short:min-w-32" disabled={!text.trim()} cue={null}>
				{t.party.send}
			</Button>
		</form>
	);
}

/** Lettered options to vote on. The viewer's own option is shown but locked. `stacked` keeps them in one column on the big screen too. */
export function VoteOptions({
	options,
	own,
	mine,
	screen,
	stacked = false,
	onVote,
}: {
	options: { key: string; text: ReactNode }[];
	own: string | null;
	mine: string | null;
	screen: boolean;
	stacked?: boolean;
	onVote: (key: string) => void;
}) {
	const t = useT();
	const spec = useStyle();
	return (
		<div className={optionGrid(screen && !stacked)}>
			{options.map((o, i) => {
				const isOwn = o.key === own;
				const chosen = o.key === mine;
				return (
					<motion.button
						key={o.key}
						type="button"
						disabled={isOwn || screen}
						aria-pressed={chosen}
						onClick={() => {
							sound.play("pop");
							navigator.vibrate?.(15);
							onVote(o.key);
						}}
						initial={{ opacity: 0, y: spec.motion.distance, rotate: spec.motion.tilt ? (i % 2 ? 2 : -2) : 0 }}
						animate={{ opacity: 1, y: 0, rotate: 0, scale: chosen ? 1.03 : 1 }}
						transition={{ ...spec.motion.enter, delay: i * 0.08 }}
						whileTap={isOwn ? undefined : { scale: 0.97 }}
						className={cx(
							"card flex items-start gap-4 p-4 text-left",
							screen && "p-6",
							chosen && "shadow-glow ring-4 ring-pop",
							isOwn && "bg-raised",
						)}
					>
						<OptionKey letter={o.key} active={chosen} />
						<span className={cx("min-w-0 flex-1 break-words pt-1.5", screen ? "text-3xl" : "text-lg")}>
							{isOwn && <Chip className="mb-1.5 flex w-fit">{t.games.impostor.yours}</Chip>}
							{o.text}
						</span>
					</motion.button>
				);
			})}
		</div>
	);
}

/** Options as a grid; the big screen sets them two across so every answer keeps a readable line length. */
export function optionGrid(screen: boolean): string {
	return screen ? "grid grid-cols-2 gap-5" : "grid gap-3";
}

export function OptionKey({ letter, active = false }: { letter: string; active?: boolean }) {
	return (
		<span
			className={cx(
				"display grid size-10 shrink-0 place-items-center rounded-pill text-xl",
				active ? "bg-pop text-on-pop" : "bg-ink text-bg",
			)}
		>
			{letter}
		</span>
	);
}

/** Small "…" typing indicator. */
export function TypingDots() {
	return (
		<span className="inline-flex gap-0.5">
			{[0, 1, 2].map((i) => (
				<motion.span
					key={i}
					className="size-1.5 rounded-full bg-current"
					animate={{ opacity: [0.2, 1, 0.2] }}
					transition={{ duration: 1, repeat: Number.POSITIVE_INFINITY, delay: i * 0.2 }}
				/>
			))}
		</span>
	);
}

export type GameViews = Record<GameId, (props: GameViewProps<never>) => ReactNode>;

/** The first-round nudge for the current phase, or null once the player knows the game. */
function usePhaseHint(stage: GameStage, screen: boolean): string | null {
	const t = useT();
	const known = useSettings((s) => s.known.includes(stage.game));
	const hints: Partial<Record<string, string>> = t.howTo.games[stage.game].hints;
	const hint = hints[stage.phase];
	return stage.round === 1 && hint && (screen || !known) ? hint : null;
}

/** A phase's inline help, left out while the phase hint already says it. */
export function useHelp(stage: GameStage, screen: boolean, help: string): string | null {
	return usePhaseHint(stage, screen) ? null : help;
}

/** A one-line nudge for the current phase in a game's first round; gone once the player knows the game. */
export function PhaseHint({ stage, screen }: { stage: GameStage; screen: boolean }) {
	const t = useT();
	const hint = usePhaseHint(stage, screen);
	if (!hint) return null;
	return (
		<motion.div
			key={stage.phase}
			className={cx(
				"mb-4 flex items-center gap-3 rounded-card border-2 border-accent border-dashed px-4 py-2 short:mb-2 short:py-1",
				screen && "text-2xl",
			)}
			initial={{ opacity: 0, y: -8 }}
			animate={{ opacity: 1, y: 0 }}
			role="note"
		>
			<Icon name="info" className={cx("size-5 shrink-0 text-accent-ink", screen && "size-8")} />
			<p className="flex-1">{hint}</p>
			{!screen && (
				<button
					type="button"
					className="-my-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-pill text-muted hover:text-ink"
					aria-label={t.common.close}
					onClick={() => updateSettings({ known: [...getSettings().known, stage.game] })}
				>
					<Icon name="close" className="size-4" />
				</button>
			)}
		</motion.div>
	);
}

/**
 * "Not right?" on a reveal. One tap flags it; a reason and a short note are optional, and the flag can be
 * taken back until the next round. The big screen only shows how many players flagged, never who.
 */
export function FlagBar({ stage, party, me, screen }: { stage: GameStage; party: PartyHandle; me: PlayerView | null; screen: boolean }) {
	const t = useT();
	const flag = stage.flag;
	if (!flag) return null;
	if (screen || !me) {
		if (flag.count === 0) return null;
		return (
			<div className="flex justify-center" role="status">
				<Chip className="screen:px-5 screen:py-2 screen:text-3xl">
					<Icon name="flag" className="size-4 screen:size-8" /> {t.flag.count(flag.count)}
				</Chip>
			</div>
		);
	}
	return <FlagControls key={flag.evidence} evidence={flag.evidence} mine={flag.mine} party={party} />;
}

function FlagControls({
	evidence,
	mine,
	party,
}: {
	evidence: string;
	mine: { reason: FlagReason | null; note: string } | null;
	party: PartyHandle;
}) {
	const t = useT();
	const share = useSettings((s) => s.share);
	const [note, setNote] = useState(mine?.note ?? "");
	const send = (reason: FlagReason | null, text: string) => party.send({ t: "flag", evidence, reason, note: text.trim() });
	if (!mine) {
		return (
			<div className="flex justify-center">
				<Button variant="plain" size="sm" className="min-h-11" onClick={() => send(null, "")}>
					<Icon name="flag" className="size-4" /> {t.flag.button}
				</Button>
			</div>
		);
	}
	return (
		<motion.div className="space-y-3" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
			<div className="flex justify-center">
				<Button
					variant="plain"
					size="sm"
					className="min-h-11 bg-ink text-bg"
					aria-pressed
					cue="leave"
					onClick={() => party.send({ t: "unflag", evidence })}
				>
					<Icon name="flag" className="size-4" /> {t.flag.on}
				</Button>
			</div>
			<fieldset aria-label={t.flag.why} className="flex flex-wrap justify-center gap-2">
				{FLAG_REASONS.map((r) => (
					<button
						key={r}
						type="button"
						aria-pressed={mine.reason === r}
						className={cx("chip min-h-11 cursor-pointer", mine.reason === r && "bg-ink text-bg")}
						onClick={() => {
							sound.play("tap");
							send(mine.reason === r ? null : r, note);
						}}
					>
						{t.flag.reasons[r]}
					</button>
				))}
			</fieldset>
			{share && (
				<Input
					aria-label={t.flag.note}
					placeholder={t.flag.note}
					maxLength={FLAG_NOTE_MAX}
					value={note}
					onChange={(e) => setNote(e.target.value)}
					onBlur={() => note.trim() !== mine.note && send(mine.reason, note)}
					onKeyDown={(e) => {
						if (e.key === "Enter") e.currentTarget.blur();
					}}
				/>
			)}
		</motion.div>
	);
}
