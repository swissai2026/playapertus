import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useMemo, useState } from "react";
import { GAMES, type GameId } from "../../shared/games";
import { pick } from "../../shared/locale";
import { knownModel } from "../../shared/models";
import type { PlayerCard, PlayerView, RoomView } from "../../shared/protocol";
import { encodeResult } from "../../shared/result";
import { useLocale, useT } from "../i18n";
import type { PartyHandle } from "../lib/party";
import { getSettings, updateSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Button, Card, Chip, cx } from "../ui/core";
import { CountUp, celebrate, Toast, useFlash } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { ModelTag } from "./kit";
import { type Final, finals, steps } from "./ranking";

type PodiumStage = Extract<RoomView["stage"], { kind: "podium" }>;

/** When each step of the podium appears, in ms after the podium opens: third, second, then a pause, then first. */
const REVEAL = [1100, 2500, 4300] as const;
/** The rest of the standings, the end card and the headline follow first place. */
const SETTLE = 5100;

/** 0: empty steps; 1, 2, 3: third, second and first place shown; 4: everything. */
type Beat = 0 | 1 | 2 | 3 | 4;

/** The end of a game: the podium fills from third place to first, then the full standings and each player's end card. */
export function Podium({
	room,
	stage,
	party,
	me,
	screen,
}: {
	room: RoomView;
	stage: PodiumStage;
	party: PartyHandle;
	me: PlayerView | null;
	screen: boolean;
}) {
	const t = useT();
	const locale = useLocale();
	const reduced = useReducedMotion() ?? false;
	const rows = useMemo(
		() => finals(stage.standings, stage.apertusScore, t.party.apertus),
		[stage.standings, stage.apertusScore, t.party.apertus],
	);
	const firsts = rows.filter((r) => r.place === 1);
	const winners = firsts.filter((r) => !r.bot);
	const apertusWins = winners.length === 0;
	const beat = useReveal(apertusWins, reduced);
	const mine = rows.find((r) => r.id === me?.id) ?? null;

	useEffect(() => {
		const known = getSettings().known;
		if (!known.includes(stage.game)) updateSettings({ known: [...known, stage.game] });
	}, [stage.game]);

	const headline = apertusWins ? t.party.apertusWins : t.party.winner(winners.map((w) => w.name));
	const rest = rows.filter((r) => r.place > 3);

	return (
		<section className={cx("space-y-5", screen && "space-y-8")} aria-labelledby="podium-title">
			<div className="text-center">
				<div className={cx("label", screen && "text-2xl")}>{pick(GAMES[stage.game].name, locale)}</div>
				<ModelTag model={room.model} className="mt-2" />
				<h2 id="podium-title" className={cx("mt-3 text-balance text-4xl", screen && "text-7xl")}>
					<AnimatePresence mode="wait" initial={false}>
						<motion.span
							key={beat >= 4 ? "won" : beat >= 2 ? "drum" : "title"}
							className="inline-block"
							initial={{ opacity: 0, y: 12 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0, y: -12 }}
							transition={{ duration: reduced ? 0 : 0.25 }}
						>
							{beat >= 4 ? headline : beat >= 2 ? t.party.finale.drumroll : t.party.podium}
						</motion.span>
					</AnimatePresence>
				</h2>
			</div>
			<p role="status" className="sr-only">
				{beat >= 4 ? [headline, mine && t.party.finale.finished(mine.place, mine.score)].filter(Boolean).join(" ") : ""}
			</p>

			<Steps rows={rows} beat={beat} me={me} screen={screen} />

			<Settled shown={beat >= 4} reduced={reduced}>
				<div className={cx("space-y-5", screen && "space-y-6")}>
					{mine && !screen && stage.cards[mine.id] && <EndCard mine={mine} card={stage.cards[mine.id] as PlayerCard} />}
					{rest.length > 0 && (
						<Card className={cx("p-2 sm:p-4", screen && "p-6")} title="SCORES" tiltKey="rest">
							<ol
								className={cx(screen ? "grid grid-cols-[repeat(auto-fit,minmax(26rem,1fr))] gap-x-10 gap-y-2" : "space-y-1")}
								aria-label={t.party.podium}
							>
								{rest.map((r) => (
									<RestRow key={r.id} row={r} mine={r.id === me?.id} screen={screen} />
								))}
							</ol>
						</Card>
					)}
					{me && !screen && <ShareResult game={stage.game} rows={rows} me={me} />}
				</div>
			</Settled>
			{me?.host && (
				<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
					<Button
						size="lg"
						cue="phase"
						onClick={() => party.send({ t: "start", game: stage.game, level: room.level, model: knownModel(room.model) })}
					>
						{t.party.playAgain}
					</Button>
					<Button size="lg" variant="plain" onClick={() => party.send({ t: "lobby" })}>
						{t.party.otherGame}
					</Button>
				</div>
			)}
		</section>
	);
}

/** Steps the reveal along and plays its cues; with reduced motion everything is there at once. */
function useReveal(apertusWins: boolean, reduced: boolean): Beat {
	const [beat, setBeat] = useState<Beat>(reduced ? 4 : 0);
	useEffect(() => {
		if (reduced) return;
		const at = (ms: number, next: Beat, cue: () => void) =>
			window.setTimeout(() => {
				setBeat(next);
				cue();
			}, ms);
		const timers = [
			at(REVEAL[0], 1, () => sound.play("podium3")),
			at(REVEAL[1], 2, () => sound.play("podium2")),
			at(REVEAL[2], 3, () => {
				sound.play("podium1");
				if (apertusWins) return;
				sound.play("winner");
				void celebrate("big");
			}),
			at(SETTLE, 4, () => apertusWins && sound.play("lose")),
		];
		return () => {
			for (const id of timers) window.clearTimeout(id);
		};
	}, [apertusWins, reduced]);
	return beat;
}

/** Holds its place while hidden, so nothing below it moves when it fades in. */
function Settled({ shown, reduced, children }: { shown: boolean; reduced: boolean; children: ReactNode }) {
	const spec = useStyle();
	return (
		<motion.div
			initial={false}
			animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: spec.motion.distance / 2 }}
			transition={reduced ? { duration: 0 } : spec.motion.enter}
			aria-hidden={!shown}
			inert={!shown}
		>
			{children}
		</motion.div>
	);
}

/** Heights of the steps. */
const STEP_HEIGHT: Record<1 | 2 | 3, string> = {
	1: "h-24 screen:h-44",
	2: "h-16 screen:h-32",
	3: "h-10 screen:h-22",
};

/** Where each step stands, left to right: second, first, third. The list itself reads first to third. */
const STEP_ORDER: Record<1 | 2 | 3, string> = { 1: "order-2", 2: "order-1", 3: "order-3" };

/** The three steps: everyone on a place stands on it together, so a tie shares a step. */
function Steps({ rows, beat, me, screen }: { rows: Final[]; beat: Beat; me: PlayerView | null; screen: boolean }) {
	const t = useT();
	return (
		<ol className={cx("grid grid-cols-3 items-end gap-2", screen && "mx-auto max-w-5xl gap-6")} aria-label={t.party.podium}>
			{steps(rows).map((step) => {
				const place = step.place;
				// Third is revealed at beat 1, second at 2, first at 3.
				const shown = beat >= 4 - place;
				return (
					<li key={place} className={cx("flex min-w-0 flex-col items-center", STEP_ORDER[place])}>
						<OnStep rows={step.rows} place={place} shown={shown} me={me} screen={screen} />
						<div
							className={cx(
								"mt-2 grid w-full place-items-center rounded-t-card border-2 border-line border-b-0",
								STEP_HEIGHT[place],
								place === 1 ? "bg-sun text-on-sun" : place === 2 ? "bg-raised text-ink" : "bg-surface text-ink",
								step.rows.length === 0 && "opacity-40",
							)}
						>
							<span className={cx("display text-3xl", screen && "text-6xl")}>
								<span className="sr-only">{t.party.board.ordinal(place)}</span>
								<span aria-hidden>{place}</span>
							</span>
						</div>
					</li>
				);
			})}
		</ol>
	);
}

/**
 * Who stands on a step: hidden until the step is revealed, then dropped in. A tie shares one score,
 * so it shows once under the names.
 */
function OnStep({
	rows,
	place,
	shown,
	me,
	screen,
}: {
	rows: Final[];
	place: 1 | 2 | 3;
	shown: boolean;
	me: PlayerView | null;
	screen: boolean;
}) {
	const t = useT();
	const spec = useStyle();
	const big = place === 1 ? (screen ? 132 : 64) : screen ? 100 : 52;
	const size = rows.length > 2 ? Math.round(big * 0.6) : rows.length > 1 ? Math.round(big * 0.8) : big;
	const drop = { opacity: 0, y: -40, scale: 0.6, rotate: spec.motion.tilt ? -12 : 0 };
	return (
		<div className={cx("flex min-h-28 w-full min-w-0 flex-col items-center justify-end text-center", screen && "min-h-52")}>
			<div className={cx("flex items-end justify-center gap-1", screen && "gap-3")}>
				{rows.map((r, i) => (
					<motion.span
						key={r.id}
						className="relative"
						aria-hidden
						initial={false}
						animate={shown ? { opacity: 1, y: 0, scale: 1, rotate: 0 } : drop}
						transition={{ ...spec.motion.snap, delay: shown ? i * 0.12 : 0 }}
					>
						<Avatar id={r.id} name={r.name} size={size} bot={r.bot} />
						{place === 1 && !r.bot && (
							<span
								className={cx(
									"absolute -top-2 -right-2 grid size-7 place-items-center rounded-pill bg-sun text-on-sun shadow-glow",
									screen && "-top-3 -right-3 size-14",
								)}
							>
								<Icon name="medal" className={screen ? "size-8" : "size-4"} />
							</span>
						)}
					</motion.span>
				))}
			</div>
			{rows[0] && (
				<motion.div
					className="flex w-full min-w-0 flex-col items-center"
					initial={false}
					animate={{ opacity: shown ? 1 : 0 }}
					transition={{ duration: 0.3, delay: shown ? rows.length * 0.12 : 0 }}
					aria-hidden={!shown}
				>
					{rows.map((r) => (
						<span
							key={r.id}
							className={cx(
								"mt-1 line-clamp-2 w-full text-balance font-bold leading-tight [overflow-wrap:anywhere]",
								screen ? "text-3xl" : "text-sm",
								r.id === me?.id && "underline decoration-2 underline-offset-4",
							)}
						>
							{r.name}
						</span>
					))}
					{rows.some((r) => r.id === me?.id) && <Chip className="mt-0.5">{t.party.you}</Chip>}
					<span className={cx("display whitespace-nowrap", screen ? "text-4xl" : "text-lg")}>
						{shown ? <CountUp value={rows[0].score} /> : 0}
					</span>
				</motion.div>
			)}
		</div>
	);
}

/** A line of the standings below the podium. */
function RestRow({ row: r, mine, screen }: { row: Final; mine: boolean; screen: boolean }) {
	const t = useT();
	return (
		<li
			className={cx(
				"flex items-center gap-3 rounded-control px-2 py-1.5",
				mine && "bg-raised ring-2 ring-accent",
				screen && "gap-5 px-4 py-2",
			)}
		>
			<span className={cx("display w-7 shrink-0 text-right text-2xl", screen && "w-12 text-4xl")}>{r.place}</span>
			<Avatar id={r.id} name={r.name} size={screen ? 52 : 36} bot={r.bot} />
			<span className={cx("line-clamp-2 min-w-0 flex-1 font-bold leading-tight [overflow-wrap:anywhere]", screen && "text-3xl")}>
				{r.name}
			</span>
			{mine && <Chip className="shrink-0">{t.party.you}</Chip>}
			{r.tied && <Chip className="shrink-0">{t.party.finale.tied}</Chip>}
			<span className={cx("display shrink-0 whitespace-nowrap text-2xl", screen && "text-4xl")}>
				<CountUp value={r.score} />
			</span>
		</li>
	);
}

/** Your game in one card: your place, your best round, and how you did against Apertus. */
function EndCard({ mine, card }: { mine: Final; card: PlayerCard }) {
	const t = useT();
	return (
		<Card className="space-y-4 p-4" title="YOU" tiltKey="card">
			<div className="flex items-end justify-between gap-3">
				<div className="min-w-0">
					<div className="label">{t.party.finale.place}</div>
					<div className="display text-balance text-4xl leading-tight">{t.party.board.ordinal(mine.place)}</div>
				</div>
				<div className="flex shrink-0 flex-col items-end gap-1">
					{mine.tied && <Chip>{t.party.finale.tied}</Chip>}
					<span className="display whitespace-nowrap text-3xl">
						<CountUp value={mine.score} />
					</span>
				</div>
			</div>
			<dl className="grid grid-cols-3 gap-2">
				<Stat
					icon="star"
					label={t.party.finale.best}
					value={card.best > 0 ? t.party.points(card.best) : "-"}
					note={card.best > 0 ? t.party.finale.round(card.bestRound) : null}
				/>
				<Stat icon="eye" label={t.party.finale.caught} value={String(card.caught)} />
				<Stat icon="bot" label={t.party.finale.fooled} value={String(card.fooled)} />
			</dl>
		</Card>
	);
}

function Stat({ icon, label, value, note = null }: { icon: "star" | "eye" | "bot"; label: string; value: string; note?: string | null }) {
	return (
		<div className="flex min-w-0 flex-col rounded-[min(var(--radius-control),0.75rem)] bg-raised p-2.5">
			<dt className="flex min-h-[2lh] items-start gap-1 text-muted text-xs leading-tight">
				<Icon name={icon} className="size-3.5 shrink-0" />
				<span className="min-w-0 text-balance">{label}</span>
			</dt>
			<dd className="pt-1">
				<span className="display block text-2xl leading-none">{value}</span>
				{note && <span className="block text-muted text-xs">{note}</span>}
			</dd>
		</div>
	);
}

/** One line to send to friends: the game, your place and whether you beat Apertus, with the way to play. */
function ShareResult({ game, rows, me }: { game: GameId; rows: Final[]; me: PlayerView }) {
	const t = useT();
	const locale = useLocale();
	const [toast, setToast] = useFlash();
	const place = rows.find((r) => r.id === me.id)?.place ?? rows.length;
	const apertus = rows.find((r) => r.bot)?.score ?? 0;
	const mine = rows.find((r) => r.id === me.id)?.score ?? 0;
	const share = async () => {
		const text = t.party.shareText(pick(GAMES[game].name, locale), place, rows.length, mine > apertus);
		const url = `${window.location.origin}/r/${encodeResult({ game, place, of: rows.length, beat: mine > apertus, locale, name: me.name })}`;
		if (navigator.share) {
			await navigator.share({ text, url }).catch(() => {});
			return;
		}
		await navigator.clipboard?.writeText(`${text} ${url}`);
		setToast(t.party.copied);
	};
	return (
		<>
			<Button variant="ghost" className="w-full" onClick={share}>
				<Icon name="share" /> {t.party.share}
			</Button>
			<Toast message={toast} />
		</>
	);
}
