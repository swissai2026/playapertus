import { motion } from "motion/react";
import { useEffect, useState } from "react";
import type { BluffAction, BluffView, BluffWord } from "../../shared/games/bluff";
import { pick } from "../../shared/locale";
import { languageLabel, useCantonName, useLocale, useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Card, Chip, cx } from "../ui/core";
import { celebrate } from "../ui/feedback";
import { Icon } from "../ui/icons";
import {
	AnswerForm,
	ApertusSays,
	AvatarStack,
	FlagBar,
	type GameViewProps,
	OptionKey,
	optionGrid,
	PointsBadge,
	Progress,
	playerById,
	RoundBar,
	TypingDots,
	useHelp,
	VoteOptions,
	Waiting,
} from "./kit";

export function Bluff(props: GameViewProps<BluffView>) {
	const { view } = props;
	switch (view.phase) {
		case "write":
			return <Write {...props} view={view} />;
		case "vote":
			return <Vote {...props} view={view} />;
		case "waiting":
			return (
				<div className="space-y-6">
					<WordCard word={view.word} screen={props.screen} />
					<ApertusSays thinking model={props.room.model} />
				</div>
			);
		case "reveal":
			return <RevealPhase {...props} view={view} />;
	}
}

/** Expressions are Swiss usage: French reads "Swiss French", German "Swiss High German". */
const SWISS: Record<string, string> = { fr: "fr-CH", de: "de-CH", it: "it-CH" };

/** The word of the round with where it is spoken. Compact once the options need the space. */
function WordCard({ word, screen, compact = false }: { word: BluffWord; screen: boolean; compact?: boolean }) {
	const cantonName = useCantonName();
	const t = useT();
	const label = languageLabel(SWISS[word.language] ?? word.language, useLocale());
	const places = word.cantons
		.slice(0, 6)
		.map((c) => cantonName(c))
		.join(", ");
	if (compact) {
		return (
			<Card tiltKey={word.term} className={cx("flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3", screen && "px-8 py-5")}>
				<p className={cx("display break-words text-3xl leading-none", screen && "text-6xl")} lang={word.language}>
					{word.term}
				</p>
				<Chip tone="accent">{label}</Chip>
				<p className="w-full text-muted text-sm">
					{t.games.bluff.usedIn} {places}
				</p>
			</Card>
		);
	}
	return (
		<Card tiltKey={word.term} className={cx("p-5 text-center", screen && "p-10")} title="WORD">
			<Chip tone="accent">{label}</Chip>
			<p className={cx("display mt-3 break-words leading-none", screen ? "text-8xl" : "text-5xl sm:text-6xl")} lang={word.language}>
				{word.term}
			</p>
			<p className="mt-4 text-muted text-sm">
				{t.games.bluff.usedIn} {places}
			</p>
		</Card>
	);
}

function Write({ view, room, stage, party, screen, me }: GameViewProps<Extract<BluffView, { phase: "write" }>>) {
	const t = useT();
	const help = useHelp(stage, screen, t.games.bluff.writeHelp);
	const writer = me !== null && view.writers.includes(me.id);
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.bluff.title} />
			<WordCard word={view.word} screen={screen} />
			{screen || !writer || view.mine !== null ? (
				<>
					{screen ? (
						<p className="flex items-center justify-center gap-2 text-2xl text-muted">
							<TypingDots /> {t.games.bluff.bluffing}
						</p>
					) : (
						<Waiting title={writer ? undefined : null}>{writer ? undefined : t.games.impostor.voterRound}</Waiting>
					)}
					<Progress room={room} done={view.done} ids={view.writers} />
				</>
			) : (
				<>
					{help && <p className="text-muted">{help}</p>}
					<AnswerForm
						maxLength={120}
						placeholder={t.games.bluff.writePlaceholder}
						error={view.rejected ? t.games.bluff.duplicate : undefined}
						onSend={(text) => party.act({ type: "write", text } satisfies BluffAction)}
					/>
				</>
			)}
		</div>
	);
}

function Vote({ view, room, stage, party, screen, me }: GameViewProps<Extract<BluffView, { phase: "vote" }>>) {
	const t = useT();
	const help = useHelp(stage, screen, t.games.bluff.voteHelp);
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.bluff.voteTitle} />
			<WordCard word={view.word} screen={screen} compact />
			{help && <p className="text-muted">{help}</p>}
			<VoteOptions
				options={view.options}
				own={view.own}
				mine={view.mine}
				screen={screen}
				onVote={(option) => party.act({ type: "vote", option } satisfies BluffAction)}
			/>
			<Progress room={room} done={view.done} />
		</div>
	);
}

function RevealPhase({ view, room, stage, party, screen, me }: GameViewProps<Extract<BluffView, { phase: "reveal" }>>) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const [shown, setShown] = useState(false);
	const apertusRight = view.apertus === view.truth;
	useEffect(() => {
		setShown(false);
		const timer = window.setTimeout(() => {
			setShown(true);
			sound.play(apertusRight ? "escaped" : "caught");
			if (!apertusRight) celebrate(screen ? "big" : "small");
		}, 1400);
		return () => window.clearTimeout(timer);
	}, [apertusRight, screen]);
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	// Once revealed, the real meaning leads; the bluffs follow in voting order.
	const options = shown ? [...view.options].sort((a, b) => Number(b.key === view.truth) - Number(a.key === view.truth)) : view.options;

	return (
		<div className="space-y-5">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<WordCard word={view.word} screen={screen} compact />
			{screen && view.apertus !== null && (
				<motion.h2
					className={cx("text-balance text-center text-7xl", apertusRight ? "text-bot" : "text-good")}
					initial={{ scale: 0.6, opacity: 0 }}
					animate={shown ? { scale: 1, opacity: 1 } : { scale: 0.6, opacity: 0 }}
					transition={spec.motion.enter}
				>
					{apertusRight ? t.games.bluff.apertusRight : t.games.bluff.apertusWrong}
				</motion.h2>
			)}
			<ApertusSays model={room.model}>
				{view.apertus === null ? (
					<span className="text-muted">…</span>
				) : (
					<span className="flex flex-wrap items-center gap-2">
						{t.games.bluff.apertusSaid} <OptionKey letter={view.apertus} />
						{shown && (
							<strong className={apertusRight ? "text-bot" : "text-good"}>
								{apertusRight ? t.games.bluff.apertusRight : t.games.bluff.apertusWrong}
							</strong>
						)}
					</span>
				)}
			</ApertusSays>
			{myPoints > 0 && (
				<div className="text-center">
					<PointsBadge points={myPoints} />
				</div>
			)}
			<div className={optionGrid(screen)}>
				{options.map((o, i) => {
					const truth = o.key === view.truth;
					const authors = o.authors.flatMap((id) => playerById(room, id) ?? []);
					return (
						<motion.div
							key={o.key}
							layout
							className={cx(
								"card p-4",
								screen && "p-6",
								shown && truth && "bg-good text-on-good",
								screen && shown && truth && "col-span-2",
							)}
							initial={{ opacity: 0, y: 20 }}
							animate={shown && truth ? { opacity: 1, y: 0, scale: [1, 1.06, 1.02] } : { opacity: 1, y: 0, scale: 1 }}
							transition={{ ...spec.motion.enter, delay: shown ? 0 : i * 0.06 }}
						>
							<div className="flex items-start gap-3">
								<OptionKey letter={o.key} />
								<p className={cx("min-w-0 flex-1 break-words pt-1.5 text-lg", screen && (shown && truth ? "text-5xl" : "text-3xl"))}>
									{shown && truth ? pick(view.meaning, locale) : o.text}
								</p>
							</div>
							{shown && truth && view.example && (
								<p className="mt-3 border-white/40 border-t pt-3 italic screen:text-xl">
									<span className="label text-on-good not-italic">{t.games.bluff.example}</span> {view.example}
								</p>
							)}
							<div className="mt-3 flex flex-wrap items-center gap-2">
								{shown &&
									(truth ? (
										<Chip className="bg-bg text-good">
											<Icon name="check" className="size-4" /> {t.games.bluff.truth}
										</Chip>
									) : (
										authors.map((author) => (
											<span key={author.id} className="flex items-center gap-1.5 text-sm screen:gap-2 screen:text-xl">
												<Avatar id={author.id} name={author.name} size={screen ? 36 : 24} /> {author.name}
											</span>
										))
									))}
								{shown && !truth && view.apertus === o.key && (
									<Chip tone="bot">
										<Icon name="bot" className="size-4" /> {t.games.bluff.fooledApertus}
									</Chip>
								)}
								<AvatarStack room={room} ids={o.voters} size={screen ? 40 : 28} className="ml-auto" />
							</div>
						</motion.div>
					);
				})}
			</div>
			<FlagBar stage={stage} party={party} me={me} screen={screen} />
		</div>
	);
}
