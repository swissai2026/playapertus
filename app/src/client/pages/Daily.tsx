import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import type { DailyOption, DailyResult, DailyState, WeekDay } from "../../shared/daily";
import { msUntilNextDay, weekGrid } from "../../shared/daily";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { modelLabel } from "../../shared/models";
import { OptionKey, VoteOptions } from "../games/kit";
import { useCantonName, useLocale, useT } from "../i18n";
import { api } from "../lib/api";
import { dailyQuery } from "../lib/queries";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Button, Card, Chip, cx, Spinner } from "../ui/core";
import { celebrate, Toast, useFlash } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Shell } from "../ui/Shell";

export default function DailyPage() {
	const t = useT();
	const locale = useLocale();
	const client = useQueryClient();
	const daily = useQuery(dailyQuery);
	const answer = useMutation({
		mutationFn: api.answerDaily,
		onSuccess: (state) => {
			client.setQueryData(["daily"], state);
			const right = state.result?.correct;
			sound.play(right ? "caught" : "escaped");
			if (right) void celebrate("small");
		},
	});
	const state = daily.data;

	return (
		<Shell>
			<div className="mx-auto max-w-2xl space-y-5 pt-2">
				<header>
					<h1 className="text-4xl sm:text-5xl">{t.daily.title}</h1>
					<p className="mt-2 text-muted">{t.daily.tagline}</p>
				</header>
				{daily.isPending && (
					<div role="status" className="grid place-items-center py-16">
						<Spinner />
						<span className="sr-only">{t.common.loading}</span>
					</div>
				)}
				{daily.isError &&
					(daily.error.message.startsWith("503") ? (
						<Card className="space-y-4 p-6 text-center">
							<p className="text-balance">{t.daily.empty(pick(GAMES.impostor.name, locale), pick(GAMES.bluff.name, locale))}</p>
							<Link to="/" className="btn btn-pop">
								{t.daily.friends} →
							</Link>
						</Card>
					) : (
						<Card role="alert" className="space-y-4 p-6 text-center">
							<p>{t.daily.failed}</p>
							<Button variant="plain" onClick={() => void daily.refetch()}>
								{t.daily.retry}
							</Button>
						</Card>
					))}
				{state && <Puzzle state={state} sending={answer.isPending} failed={answer.isError} onAnswer={(choice) => answer.mutate(choice)} />}
			</div>
		</Shell>
	);
}

function Puzzle({
	state,
	sending,
	failed,
	onAnswer,
}: {
	state: DailyState;
	sending: boolean;
	failed: boolean;
	onAnswer: (choice: string) => void;
}) {
	const t = useT();
	const cantonName = useCantonName();
	const { puzzle, result } = state;
	const [picked, setPicked] = useState<string | null>(null);
	const canAnswer = !result && !sending;

	useEffect(() => {
		if (!canAnswer) return;
		const onKey = (e: KeyboardEvent) => {
			if (e.ctrlKey || e.metaKey || e.altKey || (e.target instanceof HTMLElement && e.target.closest("input, textarea, select"))) return;
			const key = e.key.toUpperCase();
			if (puzzle.options.some((o) => o.key === key)) setPicked(key);
			else if (e.key === "Enter" && picked && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement))
				onAnswer(picked);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [canAnswer, picked, puzzle.options, onAnswer]);
	const [fresh] = useState(!result);
	const help = puzzle.kind === "impostor" ? t.daily.help.impostor(puzzle.place) : t.daily.help.bluff(puzzle.place);

	return (
		<>
			<div className="flex flex-wrap items-center gap-2">
				<Chip>{t.daily.number(puzzle.number)}</Chip>
				<Chip tone={state.streak > 0 ? "accent" : undefined}>
					<Icon name="fire" className="size-4" /> {t.daily.streak(state.streak)}
				</Chip>
			</div>

			<h2 className="text-balance text-3xl sm:text-4xl">{t.daily.question[puzzle.kind]}</h2>

			<Card tiltKey={puzzle.day} className="p-5" title="DAILY">
				<div className="mb-2 flex flex-wrap items-center gap-2">
					<Chip tone="accent">
						<Icon name="pin" className="size-4" /> {puzzle.place}
					</Chip>
					{puzzle.canton && <span className="label">{cantonName(puzzle.canton)}</span>}
				</div>
				<p className="display text-2xl leading-tight sm:text-3xl">“{puzzle.prompt}”</p>
				<p className="mt-3 text-muted">{help}</p>
			</Card>

			{result ? (
				<Outcome state={state} result={result} fresh={fresh} />
			) : (
				<>
					<VoteOptions options={puzzle.options} own={null} mine={picked} screen={false} onVote={setPicked} />
					{failed && (
						<p role="alert" className="font-bold text-bad">
							{t.daily.failed}
						</p>
					)}
					<p className="text-muted text-sm">
						{t.daily.pick} <span className="hidden pointer-fine:inline">{t.daily.keys}</span>
					</p>
					<div className="sticky bottom-3 z-10">
						<Button size="lg" className="w-full" disabled={!picked || sending} cue="submit" onClick={() => picked && onAnswer(picked)}>
							{sending ? <Spinner /> : t.daily.lockIn}
						</Button>
					</div>
				</>
			)}
		</>
	);
}

function Outcome({ state, result, fresh }: { state: DailyState; result: DailyResult; fresh: boolean }) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const { puzzle } = state;
	const [message, flash] = useFlash();
	const heading = useRef<HTMLHeadingElement>(null);
	const found = result.total ? Math.round(((result.counts[result.answer] ?? 0) / result.total) * 100) : 0;

	useEffect(() => {
		if (fresh) heading.current?.focus();
	}, [fresh]);

	const share = async () => {
		const text = [
			t.daily.shareTitle(puzzle.number),
			result.correct ? t.daily.shareOutcome.right : t.daily.shareOutcome.wrong,
			`${weekGrid(result.week)} ${t.daily.streak(state.streak)}`,
			`${location.origin}/daily`,
		].join("\n");
		if (navigator.share) {
			try {
				await navigator.share({ text });
				return;
			} catch {
				return;
			}
		}
		try {
			await navigator.clipboard.writeText(text);
			flash(t.daily.copied);
		} catch {
			flash(t.daily.failed);
		}
	};

	return (
		<motion.div
			className="space-y-5"
			initial={{ opacity: 0, y: spec.motion.distance }}
			animate={{ opacity: 1, y: 0 }}
			transition={spec.motion.enter}
		>
			<div className="text-center">
				<h2 ref={heading} tabIndex={-1} className={cx("text-balance text-5xl outline-none", result.correct ? "text-good" : "text-bot")}>
					{result.correct ? t.daily.right : t.daily.wrong}
				</h2>
				<p className="mt-1 text-muted">{result.correct ? t.daily.rightHelp : t.daily.wrongHelp}</p>
				<p className="display mt-3 text-xl">{t.daily.crowd[puzzle.kind](found)}</p>
			</div>

			<ul className="grid gap-3">
				{puzzle.options.map((o) => (
					<ResultRow key={o.key} option={o} state={state} result={result} />
				))}
			</ul>
			<p className="label">{t.daily.answered(result.total)}</p>

			{result.comment && (
				<Card className="p-4">
					<p className="label mb-1 text-bot">{t.party.apertus}</p>
					<p>{pick(result.comment, locale)}</p>
				</Card>
			)}

			<Card className="space-y-4 p-5">
				<div className="flex items-center gap-4">
					<span className="display flex items-center gap-1 text-5xl text-accent-ink tabular-nums">
						<Icon name="fire" className="size-9" /> {state.streak}
					</span>
					<div>
						<p className="font-bold">{t.daily.streak(state.streak)}</p>
						<p className="text-muted text-sm">{t.daily.best(result.best)}</p>
					</div>
				</div>
				<div>
					<p className="label mb-2">{t.daily.week}</p>
					<ol className="flex gap-1.5">
						{result.week.map((day, i) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: the week is a fixed row of seven days
							<WeekCell key={i} day={day} today={i === result.week.length - 1} />
						))}
					</ol>
				</div>
				<Button size="lg" className="w-full" onClick={() => void share()}>
					<Icon name="share" className="size-5" /> {t.daily.share}
				</Button>
			</Card>

			<Countdown />
			<div className="flex justify-center">
				<Link to="/" className="btn btn-plain">
					{t.daily.friends} →
				</Link>
			</div>
			<Toast message={message} />
		</motion.div>
	);
}

function Countdown() {
	const t = useT();
	const client = useQueryClient();
	const [left, setLeft] = useState(() => msUntilNextDay(Date.now()));
	useEffect(() => {
		const id = window.setInterval(() => {
			const next = msUntilNextDay(Date.now());
			setLeft((before) => {
				if (next > before) void client.invalidateQueries({ queryKey: ["daily"] });
				return next;
			});
		}, 1000);
		return () => window.clearInterval(id);
	}, [client]);
	const seconds = Math.floor(left / 1000);
	const clock = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
		.map((n) => String(n).padStart(2, "0"))
		.join(":");
	return (
		<div className="text-center">
			<p className="label">{t.daily.done}</p>
			<p className="mt-1 text-muted">{t.daily.nextIn}</p>
			<time className="display text-4xl tabular-nums" dateTime={`PT${seconds}S`}>
				{clock}
			</time>
		</div>
	);
}

function ResultRow({ option, state, result }: { option: DailyOption; state: DailyState; result: DailyResult }) {
	const t = useT();
	const real = option.key === result.answer;
	const mine = option.key === result.choice;
	const percent = result.total ? Math.round(((result.counts[option.key] ?? 0) / result.total) * 100) : 0;
	const impostor = state.puzzle.kind === "impostor";
	return (
		<li className={cx("card p-4", real && "ring-4 ring-good", mine && !real && "ring-4 ring-bad")}>
			<div className="flex items-start gap-3">
				<OptionKey letter={option.key} active={mine} />
				<p className="min-w-0 flex-1 break-words pt-1 text-lg">{option.text}</p>
			</div>
			<div className="mt-3 flex flex-wrap items-center gap-2">
				{real ? (
					<Chip tone={impostor ? "bot" : "good"}>
						<Icon name={impostor ? "bot" : "check"} className="size-4" /> {impostor ? t.daily.tag.apertus : t.daily.tag.real}
					</Chip>
				) : (
					<Chip>{impostor ? t.daily.tag.human : t.daily.tag.fake}</Chip>
				)}
				{real && impostor && <Chip>{t.daily.answerBy(modelLabel(result.model))}</Chip>}
				{mine && <Chip tone="pop">{t.daily.yours}</Chip>}
			</div>
			<div className="mt-3 flex items-center gap-3">
				<div className="h-3 flex-1 overflow-hidden rounded-pill border-2 border-line bg-raised" aria-hidden>
					<motion.div
						className={cx("h-full", real ? "bg-good" : "bg-ink")}
						initial={{ width: 0 }}
						animate={{ width: `${percent}%` }}
						transition={{ duration: 0.6 }}
					/>
				</div>
				<span className="display w-12 text-right text-xl tabular-nums">{percent}%</span>
			</div>
		</li>
	);
}

function WeekCell({ day, today }: { day: WeekDay; today: boolean }) {
	const t = useT();
	return (
		<li
			role="img"
			aria-label={t.daily.weekDay[day]}
			className={cx(
				"grid size-10 flex-1 place-items-center rounded-md",
				day === "right" && "bg-good text-on-good",
				day === "wrong" && "bg-bad text-on-bad",
				day === "none" && "border-2 border-line bg-raised text-muted",
				today && "ring-2 ring-ink ring-offset-2 ring-offset-bg",
			)}
		>
			{day !== "none" && <Icon name={day === "right" ? "check" : "close"} className="size-5" strokeWidth={3} />}
		</li>
	);
}
