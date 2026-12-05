import { motion } from "motion/react";
import { useEffect, useState } from "react";
import type { Hue, Measures, PainterAction, PainterOption, PainterView } from "../../shared/games/painter";
import { pick } from "../../shared/locale";
import { useFormat, useLocale, useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Card, Chip, cx, DOT } from "../ui/core";
import { celebrate } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { DataArt } from "./DataArt";
import { ApertusSays, AvatarStack, FlagBar, type GameViewProps, OptionKey, PointsBadge, Progress, RoundBar, VoteOptions } from "./kit";

/** The network is complete a little before time is up, so the last seconds show the whole picture. */
const GROW_SHARE = 0.85;

export function Painter(props: GameViewProps<PainterView>) {
	const { view } = props;
	switch (view.phase) {
		case "guess":
			return <Guess {...props} view={view} />;
		case "waiting":
			return <Waiting {...props} view={view} />;
		case "reveal":
			return <Reveal {...props} view={view} />;
	}
}

/** When the network starts growing on this device's clock, and how long it grows: the round's own timer. */
function useGrowth({ stage, party }: Pick<GameViewProps<PainterView>, "stage" | "party">): { start: number; ms: number } {
	const [mounted] = useState(() => Date.now());
	const { deadline, duration } = stage;
	if (deadline === null || !duration) return { start: mounted, ms: 30_000 };
	return { start: deadline - party.skew - duration, ms: duration * GROW_SHARE };
}

function OptionText({ option, screen }: { option: PainterOption; screen: boolean }) {
	const locale = useLocale();
	return (
		<>
			<span className={cx("block font-bold leading-tight", screen ? "text-3xl" : "text-lg")}>{pick(option.title, locale)}</span>
			<span className={cx("block text-muted", screen ? "text-xl" : "text-sm")}>{option.artist}</span>
		</>
	);
}

function Guess({ view, room, stage, party, screen, me }: GameViewProps<Extract<PainterView, { phase: "guess" }>>) {
	const t = useT();
	const text = t.games.painter;
	const { start, ms } = useGrowth({ stage, party });
	const art = <DataArt src={view.image} start={start} ms={ms} label={text.canvas} className={screen ? "max-h-[62vh]" : "max-h-[30vh]"} />;
	const options = (
		<VoteOptions
			options={view.options.map((o) => ({ key: o.key, text: <OptionText option={o} screen={screen} /> }))}
			own={null}
			mine={view.mine}
			screen={screen}
			stacked
			onVote={(option) => {
				if (view.mine === null) party.act({ type: "guess", option } satisfies PainterAction);
			}}
		/>
	);
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={text.title} />
			{screen ? (
				<div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-center gap-8">
					<div className="space-y-3">
						{art}
						<p className="text-center text-2xl text-muted">{text.help}</p>
					</div>
					{options}
				</div>
			) : (
				<>
					{art}
					{view.mine !== null && <p className="text-center text-muted text-sm">{text.locked}</p>}
					{options}
				</>
			)}
			<Progress room={room} done={view.done} />
		</div>
	);
}

function Waiting({ view, room, stage, party, screen, me }: GameViewProps<Extract<PainterView, { phase: "waiting" }>>) {
	const t = useT();
	return (
		<div className="space-y-6">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<DataArt src={view.image} start={0} ms={1} label={t.games.painter.canvas} className={screen ? "max-h-[60vh]" : "max-h-[40vh]"} />
			<ApertusSays thinking model={room.model} />
		</div>
	);
}

/** Each colour family as a swatch: the data is the colour itself, so these are literal, not a palette. */
const SWATCH: Record<Hue, string> = {
	black: "#1b1b1f",
	gray: "#8d8d93",
	white: "#f4f2ec",
	brown: "#7b5434",
	red: "#c43c2f",
	orange: "#e38a2d",
	yellow: "#e9c94a",
	olive: "#808238",
	green: "#4e8f52",
	blue: "#3d6fb5",
	pink: "#e7a3b6",
};

/** What Apertus was given instead of the painting: the colour shares as one bar, then brightness and shape. */
function Numbers({ measures, screen }: { measures: Measures; screen: boolean }) {
	const t = useT();
	const f = useFormat();
	const text = t.games.painter;
	return (
		<Card className={cx("space-y-3", screen ? "p-6" : "p-4")} delay={0.3}>
			<h3 className="label">{text.numbers}</h3>
			<div
				className={cx("flex gap-0.5 overflow-hidden rounded-md bg-raised", screen ? "h-10" : "h-6")}
				role="img"
				aria-label={text.palette}
			>
				{measures.palette.map(([hue, share]) => (
					<span key={hue} className="rounded-sm ring-1 ring-line/60 ring-inset" style={{ width: `${share}%`, background: SWATCH[hue] }} />
				))}
			</div>
			<ul className={cx("flex flex-wrap gap-x-4 gap-y-1", screen ? "text-2xl" : "text-sm")}>
				{measures.palette.map(([hue, share]) => (
					<li key={hue} className="flex items-center gap-1.5">
						<span
							className={cx("shrink-0 rounded-sm ring-1 ring-line/60 ring-inset", screen ? "size-5" : "size-3")}
							style={{ background: SWATCH[hue] }}
						/>
						{text.hues[hue]} <span className="font-mono tabular-nums">{f.percent(share / 100)}</span>
					</li>
				))}
			</ul>
			<p className={cx("text-muted", screen ? "text-xl" : "text-sm")}>
				{text.brightness(f.percent(measures.brightness / 100))}
				{DOT}
				{text.ratio(f.number(measures.ratio))}
			</p>
		</Card>
	);
}

function Reveal({ view, room, stage, party, screen, me }: GameViewProps<Extract<PainterView, { phase: "reveal" }>>) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const text = t.games.painter;
	const answer = view.options.find((o) => o.key === view.answer) as PainterOption;
	const guess = view.apertus ? view.options.find((o) => o.key === view.apertus?.key) : undefined;
	const apertusRight = view.apertus?.key === view.answer;
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const humansRight = Object.values(view.points).some((n) => n > 0);
	useEffect(() => {
		if (view.apertus) sound.play(apertusRight ? "escaped" : "caught");
		if (screen ? humansRight : myPoints > 0) celebrate(screen ? "big" : "small");
	}, [view.apertus, apertusRight, screen, humansRight, myPoints]);

	const painting = (
		<figure className="space-y-3 text-center">
			<motion.img
				src={view.image}
				alt={pick(answer.title, locale)}
				className={cx("mx-auto block w-auto max-w-full rounded-card shadow-lg", screen ? "max-h-[50vh]" : "max-h-[36vh]")}
				initial={{ opacity: 0, scale: 0.94 }}
				animate={{ opacity: 1, scale: 1 }}
				transition={spec.motion.enter}
			/>
			<figcaption>
				<strong className={cx("display block text-balance leading-tight", screen ? "text-5xl" : "text-3xl")}>
					{pick(answer.title, locale)}
				</strong>
				<span className={cx("mt-1 block text-muted", screen ? "text-2xl" : "text-base")}>
					{answer.artist}, {view.year}
					{DOT}
					{view.museum}
				</span>
				{screen ? (
					<span className="mt-1 block text-lg text-muted">{text.credit}</span>
				) : (
					<a href={view.source} target="_blank" rel="noreferrer" className="mt-1 inline-block text-muted text-xs underline">
						{text.credit}
					</a>
				)}
			</figcaption>
		</figure>
	);
	const apertus = (
		<ApertusSays model={room.model}>
			{view.apertus && guess ? (
				<>
					<p className="flex flex-wrap items-center gap-2">
						{text.apertusPicked} <OptionKey letter={guess.key} active={apertusRight} />
						<strong>{pick(guess.title, locale)}</strong>
					</p>
					<p className={cx("mt-1 font-bold", apertusRight ? "text-bot" : "text-good")}>
						{apertusRight ? text.apertusRight : text.apertusWrong}
					</p>
					{view.apertus.why && <p className={cx("mt-1 text-muted", screen ? "text-xl" : "text-sm")}>“{view.apertus.why}”</p>}
				</>
			) : (
				<span className="text-muted">{text.apertusNone}</span>
			)}
		</ApertusSays>
	);
	const options = (
		<div className={cx("grid", screen ? "gap-3" : "gap-2")}>
			{view.options.map((o, i) => {
				const truth = o.key === view.answer;
				const voters = Object.keys(view.votes).filter((id) => view.votes[id] === o.key);
				return (
					<motion.div
						key={o.key}
						className={cx("card flex items-center gap-3", screen ? "px-5 py-3" : "px-3 py-2", truth && "bg-good text-on-good")}
						initial={{ opacity: 0, x: -spec.motion.distance }}
						animate={{ opacity: 1, x: 0 }}
						transition={{ ...spec.motion.enter, delay: 0.4 + i * 0.08 }}
					>
						<OptionKey letter={o.key} />
						<span className="min-w-0 flex-1">
							<span className={cx("block truncate", truth && "font-bold", screen ? "text-2xl" : "text-base")}>{pick(o.title, locale)}</span>
							{!screen && <span className={cx("block truncate text-xs", truth ? "opacity-80" : "text-muted")}>{o.artist}</span>}
						</span>
						{view.apertus?.key === o.key && (
							<Chip tone="bot" className="shrink-0">
								<Icon name="bot" className="size-4" /> <span className="max-sm:sr-only">{t.party.apertus}</span>
							</Chip>
						)}
						{truth && <Icon name="check" className={cx("shrink-0", screen ? "size-8" : "size-5")} strokeWidth={3} />}
						<AvatarStack size={screen ? 40 : 24} room={room} ids={voters} className="shrink-0" />
					</motion.div>
				);
			})}
		</div>
	);
	const fact = (
		<Card className={cx("space-y-2", screen ? "p-6" : "p-4")} delay={0.5}>
			<h3 className="label">{text.museumFact}</h3>
			<p className={cx("text-balance leading-snug", screen ? "text-2xl" : "text-lg")}>{pick(view.fact, locale)}</p>
		</Card>
	);

	if (screen) {
		return (
			<div className="space-y-5">
				<div className="grid grid-cols-[minmax(0,4fr)_minmax(0,5fr)] items-start gap-8">
					<div className="space-y-5">
						{painting}
						{fact}
					</div>
					<div className="space-y-4">
						{apertus}
						<Numbers measures={view.measures} screen />
						{options}
					</div>
				</div>
				<FlagBar stage={stage} party={party} me={me} screen />
			</div>
		);
	}
	return (
		<div className="space-y-5">
			<RoundBar stage={stage} party={party} me={me} />
			{painting}
			{myPoints > 0 && (
				<div className="text-center">
					<PointsBadge points={myPoints} />
				</div>
			)}
			{apertus}
			<Numbers measures={view.measures} screen={false} />
			{options}
			{fact}
			<FlagBar stage={stage} party={party} me={me} screen={false} />
		</div>
	);
}
