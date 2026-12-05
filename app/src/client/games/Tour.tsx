import { motion, useReducedMotion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import type { TourAction, TourCard, TourView, Verdict } from "../../shared/games/tour";
import { VERDICTS } from "../../shared/games/tour";
import { pick } from "../../shared/locale";
import { languageLabel, useCantonName, useLocale, useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Card, Chip, cx } from "../ui/core";
import { celebrate } from "../ui/feedback";
import { Icon, type IconName } from "../ui/icons";
import { ApertusSays, FlagBar, type GameViewProps, ModelTag, PointsBadge, Progress, playerById, RoundBar, TypingDots } from "./kit";

export function Tour(props: GameViewProps<TourView>) {
	const { view } = props;
	switch (view.phase) {
		case "explain":
			return (
				<div className="space-y-6">
					<RoundBar stage={props.stage} party={props.party} me={props.me} />
					<CardView card={view.card} screen={props.screen} />
					<ApertusSays thinking model={props.room.model} />
				</div>
			);
		case "verdict":
			return <Verdicts {...props} view={view} />;
		case "waiting":
			return (
				<div className="space-y-6">
					<CardView card={view.card} text={view.text} model={props.room.model} screen={props.screen} />
					<ApertusSays thinking model={props.room.model} />
				</div>
			);
		case "reveal":
			return <Reveal {...props} view={view} />;
	}
}

/** What the room judges: a title, and the words Apertus used. A trap looks exactly like a real card. */
function CardView({
	card,
	text,
	screen,
	compact = false,
	model,
	children,
}: {
	card: TourCard;
	text?: string;
	/** The model that wrote the text, shown under it. */
	model?: string;
	screen: boolean;
	compact?: boolean;
	children?: ReactNode;
}) {
	// A long compound word gets a smaller size on the big screen rather than breaking mid-word.
	const long = Math.max(...card.title.split(/\s+/).map((w) => w.length)) > 11;
	const big = compact ? (long ? "text-4xl" : "text-5xl") : long ? "text-7xl" : "text-8xl";
	return (
		<Card tiltKey={card.title} className={cx("space-y-3 p-5", screen && "space-y-5 p-10")} title="CARD">
			<p className={cx("display break-words leading-none", screen ? big : "text-4xl sm:text-5xl")}>{card.title}</p>
			{text && <p className={cx("text-balance leading-snug", screen ? (compact ? "text-3xl" : "text-5xl") : "text-xl")}>{text}</p>}
			{text && model && <ModelTag model={model} />}
			{children}
		</Card>
	);
}

const VERDICT_LOOK: Record<Verdict, { icon: IconName; disc: string }> = {
	ok: { icon: "check", disc: "bg-good text-on-good" },
	wrong: { icon: "close", disc: "bg-bad text-on-bad" },
	unsure: { icon: "info", disc: "bg-raised text-ink" },
};

function Verdicts({ view, room, stage, party, screen, me }: GameViewProps<Extract<TourView, { phase: "verdict" }>>) {
	const t = useT();
	const spec = useStyle();
	if (screen) {
		return (
			<div className="space-y-10">
				<CardView card={view.card} text={view.text} model={room.model} screen />
				<div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6">
					<div className="space-y-3">
						<h2 className="text-balance text-5xl">{t.games.tour.title}</h2>
						<p className="flex items-center gap-3 text-3xl text-muted">
							<TypingDots /> {t.games.tour.deciding}
						</p>
					</div>
					<Progress room={room} done={view.done} />
				</div>
			</div>
		);
	}
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.tour.title} />
			<CardView card={view.card} text={view.text} model={room.model} screen={screen} />
			{me ? (
				<>
					<p className="text-muted">{t.games.tour.help}</p>
					<div className="grid gap-3">
						{VERDICTS.map((verdict, i) => {
							const chosen = view.mine === verdict;
							return (
								<motion.button
									key={verdict}
									type="button"
									aria-pressed={chosen}
									onClick={() => {
										sound.play("pop");
										navigator.vibrate?.(15);
										party.act({ type: "verdict", verdict } satisfies TourAction);
									}}
									initial={{ opacity: 0, y: spec.motion.distance }}
									animate={{ opacity: 1, y: 0, scale: chosen ? 1.03 : 1 }}
									transition={{ ...spec.motion.enter, delay: i * 0.08 }}
									whileTap={{ scale: 0.97 }}
									className={cx("card flex items-center gap-4 p-4 text-left", chosen && "shadow-glow ring-4 ring-pop")}
								>
									<span className={cx("grid size-11 shrink-0 place-items-center rounded-pill", VERDICT_LOOK[verdict].disc)}>
										<Icon name={VERDICT_LOOK[verdict].icon} className="size-6" strokeWidth={3} />
									</span>
									<span className="min-w-0 flex-1">
										<span className="block font-bold text-xl">{t.games.tour.verdicts[verdict]}</span>
										<span className="block text-muted text-sm">{t.games.tour.verdictHelp[verdict]}</span>
									</span>
								</motion.button>
							);
						})}
					</div>
				</>
			) : null}
			<Progress room={room} done={view.done} />
		</div>
	);
}

/** Expressions are Swiss usage: French reads "Swiss French", German "Swiss High German". */
const SWISS: Record<string, string> = { fr: "fr-CH", de: "de-CH", it: "it-CH" };

function sourceHost(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

function Reveal({ view, room, stage, party, screen, me }: GameViewProps<Extract<TourView, { phase: "reveal" }>>) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const cantonName = useCantonName();
	const reduced = useReducedMotion();
	const [shown, setShown] = useState(false);
	useEffect(() => {
		setShown(false);
		const timer = window.setTimeout(
			() => {
				setShown(true);
				if (view.check === "wrong") {
					sound.play("caught");
					celebrate(screen ? "big" : "small");
				} else if (view.check === "match") sound.play("escaped");
			},
			reduced ? 0 : 1200,
		);
		return () => window.clearTimeout(timer);
	}, [view.check, screen, reduced]);
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const language = view.language ? languageLabel(SWISS[view.language] ?? view.language, locale) : null;
	const places = view.cantons
		.slice(0, 6)
		.map((c) => cantonName(c))
		.join(", ");
	const headline = view.trap ? t.games.tour.trap : view.check ? t.games.tour.check[view.check] : null;

	const answer = (
		<motion.div
			className="min-w-0"
			initial={{ opacity: 0, y: spec.motion.distance }}
			animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: spec.motion.distance }}
			transition={spec.motion.enter}
		>
			<Card tiltKey={view.card.title} className={cx("bg-good text-on-good", screen ? "space-y-5 p-8" : "space-y-3 p-5")}>
				<div className="label text-on-good">{view.trap ? t.games.tour.truth : t.games.tour.reference}</div>
				<p className={cx("text-balance leading-snug", screen ? "text-4xl" : "text-xl")}>{pick(view.reference, locale)}</p>
				{view.example && (
					<div className="space-y-1 border-white/40 border-t pt-3">
						<div className="label text-on-good">{t.games.tour.example}</div>
						<p className={cx("text-balance italic", screen && "text-2xl leading-snug")}>{view.example}</p>
					</div>
				)}
				{(language || places || view.source) && (
					<p className={cx("flex flex-wrap items-center gap-x-3 gap-y-1", screen ? "text-2xl" : "text-sm")}>
						{language && <span lang={view.language ?? undefined}>{language}</span>}
						{places && <span>{places}</span>}
						{view.source &&
							(screen ? (
								<span>{sourceHost(view.source)}</span>
							) : (
								<a className="underline" href={view.source} target="_blank" rel="noreferrer">
									{t.games.tour.source}
								</a>
							))}
					</p>
				)}
			</Card>
		</motion.div>
	);

	const bars = (
		<Card className={cx("space-y-3 p-4", screen && "space-y-4 p-6")}>
			<div className="label">{t.games.tour.room}</div>
			<div className={cx("space-y-3", screen && "grid grid-cols-3 items-start gap-8 space-y-0")}>
				{VERDICTS.map((verdict) => {
					const ids = view.verdicts[verdict];
					const total = VERDICTS.reduce((n, v) => n + view.verdicts[v].length, 0);
					return (
						<div key={verdict} className="space-y-1.5">
							<div className={cx("flex items-center gap-2 font-bold", screen && "text-2xl")}>
								<span className={cx("grid size-7 place-items-center rounded-pill", VERDICT_LOOK[verdict].disc, screen && "size-12")}>
									<Icon name={VERDICT_LOOK[verdict].icon} className={cx("size-4", screen && "size-7")} strokeWidth={3} />
								</span>
								{t.games.tour.verdicts[verdict]}
								<span className="ml-auto tabular-nums">{ids.length}</span>
							</div>
							<div className={cx("h-3 overflow-hidden rounded-pill bg-raised", screen && "h-5")}>
								<motion.div
									className={cx("h-full rounded-pill", verdict === "ok" ? "bg-good" : verdict === "wrong" ? "bg-bad" : "bg-muted")}
									initial={{ width: 0 }}
									animate={{ width: total ? `${(ids.length / total) * 100}%` : 0 }}
									transition={spec.motion.enter}
								/>
							</div>
							{ids.length > 0 && (
								<div className="flex flex-wrap gap-2">
									{ids.map((id) => {
										const player = playerById(room, id);
										const local = view.inScope.includes(id);
										return (
											<span
												key={id}
												className={cx(
													"flex items-center gap-1.5 rounded-pill py-0.5 pr-2.5 pl-0.5",
													screen ? "text-2xl" : "text-sm",
													local && "bg-raised",
												)}
											>
												<Avatar id={id} name={player?.name ?? "?"} size={screen ? 40 : 24} />
												{player?.name}
												{local && (
													<Icon name="pin" className={cx("size-3.5 text-accent-ink", screen && "size-6")} aria-label={t.games.tour.local} />
												)}
											</span>
										);
									})}
								</div>
							)}
						</div>
					);
				})}
			</div>
			{view.inScope.length > 0 && (
				<p className={cx("flex items-center gap-1.5 text-muted", screen ? "text-2xl" : "text-sm")}>
					<Icon name="pin" className={cx("size-3.5", screen && "size-6")} /> {t.games.tour.localHelp}
				</p>
			)}
		</Card>
	);

	const headlineTone = view.trap ? "text-bad" : view.check === "wrong" ? "text-good" : "text-bot";
	if (screen) {
		return (
			<div className="space-y-6">
				<div className="grid grid-cols-2 items-start gap-10">
					<div className="space-y-5">
						{headline && (
							<motion.h2
								className={cx("text-balance text-7xl", headlineTone)}
								initial={{ scale: 0.7, opacity: 0 }}
								animate={shown ? { scale: 1, opacity: 1 } : { scale: 0.7, opacity: 0 }}
								transition={spec.motion.enter}
							>
								{headline}
							</motion.h2>
						)}
						<CardView card={view.card} text={view.text} model={view.trap ? undefined : room.model} screen compact />
						{view.trap && <p className="text-balance font-bold text-3xl">{t.games.tour.trapHelp}</p>}
					</div>
					{answer}
				</div>
				{bars}
				<FlagBar stage={stage} party={party} me={me} screen />
			</div>
		);
	}

	return (
		<div className="space-y-5">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<CardView card={view.card} text={view.text} model={view.trap ? undefined : room.model} screen={screen}>
				{headline && (
					<Chip tone={view.trap ? "bad" : view.check === "match" ? "bot" : view.check === "wrong" ? "good" : undefined}>
						<Icon name={view.trap ? "flag" : "bot"} className="size-4" /> {headline}
					</Chip>
				)}
			</CardView>
			{view.trap && (
				<motion.p
					className={cx("text-balance font-bold", screen ? "text-3xl" : "text-lg")}
					initial={{ opacity: 0 }}
					animate={{ opacity: shown ? 1 : 0 }}
				>
					{t.games.tour.trapHelp}
				</motion.p>
			)}
			{myPoints > 0 && (
				<div className="text-center">
					<PointsBadge points={myPoints} />
				</div>
			)}
			{screen ? (
				<div className="grid grid-cols-2 items-start gap-6">
					{answer}
					{bars}
				</div>
			) : (
				<>
					{answer}
					{bars}
				</>
			)}
			<FlagBar stage={stage} party={party} me={me} screen={screen} />
		</div>
	);
}
