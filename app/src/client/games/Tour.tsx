import { motion } from "motion/react";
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
import { ApertusSays, FlagBar, type GameViewProps, PointsBadge, Progress, playerById, RoundBar, TypingDots } from "./kit";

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
					<CardView card={view.card} text={view.text} screen={props.screen} />
					<ApertusSays thinking model={props.room.model} />
				</div>
			);
		case "reveal":
			return <Reveal {...props} view={view} />;
	}
}

/** What the room judges: a title, and the words Apertus used. A trap looks exactly like a real card. */
function CardView({ card, text, screen, children }: { card: TourCard; text?: string; screen: boolean; children?: ReactNode }) {
	return (
		<Card tiltKey={card.title} className={cx("space-y-3 p-5", screen && "space-y-5 p-10")} title="CARD">
			<p className={cx("display break-words text-4xl leading-none sm:text-5xl", screen && "text-7xl")}>{card.title}</p>
			{text && <p className={cx("text-balance text-xl leading-snug", screen && "text-4xl")}>{text}</p>}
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
			<div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-center gap-10">
				<CardView card={view.card} text={view.text} screen />
				<div className="space-y-8">
					<h2 className="text-balance text-7xl">{t.games.tour.title}</h2>
					<p className="flex items-center gap-3 text-3xl text-muted">
						<TypingDots /> {t.games.tour.deciding}
					</p>
					<Progress room={room} done={view.done} />
				</div>
			</div>
		);
	}
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.tour.title} />
			<CardView card={view.card} text={view.text} screen={screen} />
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

function Reveal({ view, room, stage, party, screen, me }: GameViewProps<Extract<TourView, { phase: "reveal" }>>) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const cantonName = useCantonName();
	const [shown, setShown] = useState(false);
	useEffect(() => {
		setShown(false);
		const timer = window.setTimeout(() => {
			setShown(true);
			if (view.check === "wrong") {
				sound.play("caught");
				celebrate(screen ? "big" : "small");
			} else if (view.check === "match") sound.play("escaped");
		}, 1200);
		return () => window.clearTimeout(timer);
	}, [view.check, screen]);
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const language = view.language ? languageLabel(SWISS[view.language] ?? view.language, locale) : null;
	const places = view.cantons
		.slice(0, 6)
		.map((c) => cantonName(c))
		.join(", ");
	const headline = view.trap ? t.games.tour.trap : view.check ? t.games.tour.check[view.check] : null;

	const answer = (
		<motion.div
			initial={{ opacity: 0, y: spec.motion.distance }}
			animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: spec.motion.distance }}
			transition={spec.motion.enter}
		>
			<Card tiltKey={view.card.title} className={cx("space-y-3 bg-good p-5 text-on-good", screen && "space-y-5 p-8")}>
				<div className="label text-on-good">{view.trap ? t.games.tour.truth : t.games.tour.reference}</div>
				<p className={cx("text-balance text-xl leading-snug", screen && "text-4xl")}>{pick(view.reference, locale)}</p>
				{view.example && (
					<p className={cx("border-white/40 border-t pt-3 italic", screen && "text-3xl")}>
						<span className="label text-on-good not-italic">{t.games.tour.example}</span> {view.example}
					</p>
				)}
				{(language || places || view.source) && (
					<p className={cx("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", screen && "text-2xl")}>
						{language && <span lang={view.language ?? undefined}>{language}</span>}
						{places && <span>{places}</span>}
						{view.source && !screen && (
							<a className="underline" href={view.source} target="_blank" rel="noreferrer">
								{t.games.tour.source}
							</a>
						)}
					</p>
				)}
			</Card>
		</motion.div>
	);

	const bars = (
		<Card className={cx("space-y-3 p-4", screen && "space-y-5 p-8")}>
			<div className="label">{t.games.tour.room}</div>
			{VERDICTS.map((verdict) => {
				const ids = view.verdicts[verdict];
				const total = VERDICTS.reduce((n, v) => n + view.verdicts[v].length, 0);
				return (
					<div key={verdict} className="space-y-1.5">
						<div className={cx("flex items-center gap-2 font-bold", screen && "text-3xl")}>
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
												"flex items-center gap-1.5 rounded-pill py-0.5 pr-2.5 pl-0.5 text-sm",
												screen && "text-2xl",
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
			{view.inScope.length > 0 && (
				<p className={cx("flex items-center gap-1.5 text-muted text-sm", screen && "text-2xl")}>
					<Icon name="pin" className={cx("size-3.5", screen && "size-6")} /> {t.games.tour.localHelp}
				</p>
			)}
		</Card>
	);

	const headlineTone = view.trap ? "text-bad" : view.check === "wrong" ? "text-good" : "text-bot";
	if (screen) {
		return (
			<div className="grid grid-cols-2 items-start gap-10">
				<div className="space-y-6">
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
					<CardView card={view.card} text={view.text} screen />
					{view.trap && <p className="text-balance font-bold text-3xl">{t.games.tour.trapHelp}</p>}
					<FlagBar stage={stage} party={party} me={me} screen />
				</div>
				<div className="space-y-6">
					{answer}
					{bars}
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-5">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<CardView card={view.card} text={view.text} screen={screen}>
				{headline && (
					<Chip tone={view.trap ? "bad" : view.check === "match" ? "bot" : view.check === "wrong" ? "good" : undefined}>
						<Icon name={view.trap ? "flag" : "bot"} className="size-4" /> {headline}
					</Chip>
				)}
			</CardView>
			{view.trap && (
				<motion.p
					className={cx("text-balance font-bold text-lg", screen && "text-3xl")}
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
