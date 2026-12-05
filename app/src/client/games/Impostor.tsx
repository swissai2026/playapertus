import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { canton } from "../../shared/cantons";
import type { ImpostorAction, ImpostorView } from "../../shared/games/impostor";
import { pick } from "../../shared/locale";
import { modelLabel } from "../../shared/models";
import { useCantonName, useLocale, useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Card, Chip, cx } from "../ui/core";
import { celebrate, Reveal } from "../ui/feedback";
import { ApertusMark, Icon } from "../ui/icons";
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

export function Impostor(props: GameViewProps<ImpostorView>) {
	const { view } = props;
	switch (view.phase) {
		case "write":
			return <Write {...props} view={view} />;
		case "waiting":
			return <Thinking {...props} view={view} />;
		case "vote":
			return <Vote {...props} view={view} />;
		case "reveal":
			return <RevealPhase {...props} view={view} />;
	}
}

function Situation({ view, screen }: { view: Pick<ImpostorView, "place" | "prompt">; screen: boolean }) {
	const cantonName = useCantonName();
	const t = useT();
	const locale = useLocale();
	return (
		<Card tiltKey={view.prompt.en} className={cx("p-5", screen && "p-8")} title="SITUATION">
			<div className="mb-2 flex items-center gap-2">
				<Chip tone="accent">
					<Icon name="pin" className="size-4" /> {view.place.town}
				</Chip>
				{!Object.values(canton(view.place.canton).name).includes(view.place.town) && (
					<span className="label">{cantonName(view.place.canton)}</span>
				)}
			</div>
			<p className={cx("display leading-tight", screen ? "text-5xl" : "text-2xl sm:text-3xl")}>“{pick(view.prompt, locale)}”</p>
			<p className="mt-3 text-muted">{t.games.impostor.placeLine(view.place.town)}</p>
		</Card>
	);
}

function Write({ view, room, stage, party, screen, me }: GameViewProps<Extract<ImpostorView, { phase: "write" }>>) {
	const t = useT();
	const writer = me !== null && view.writers.includes(me.id);
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} />
			<Situation view={view} screen={screen} />
			{screen ? (
				<div className="space-y-6">
					<Progress room={room} done={view.done} ids={view.writers} />
					<ApertusSays model={room.model}>
						<span className="inline-flex items-center gap-2">
							<TypingDots /> {t.party.apertusThinking}
						</span>
					</ApertusSays>
				</div>
			) : !writer || view.mine !== null ? (
				<>
					{writer ? <Waiting /> : <Waiting title={null}>{t.games.impostor.voterRound}</Waiting>}
					<Progress room={room} done={view.done} ids={view.writers} />
				</>
			) : (
				<AnswerForm
					maxLength={160}
					placeholder={t.games.impostor.writePlaceholder}
					onSend={(text) => party.act({ type: "write", text } satisfies ImpostorAction)}
				/>
			)}
		</div>
	);
}

function Thinking({ view, screen, room }: GameViewProps<Extract<ImpostorView, { phase: "waiting" }>>) {
	return (
		<div className="space-y-6">
			<Situation view={view} screen={screen} />
			<ApertusSays thinking model={room.model} />
		</div>
	);
}

function Vote({ view, room, stage, party, screen, me }: GameViewProps<Extract<ImpostorView, { phase: "vote" }>>) {
	const t = useT();
	const help = useHelp(stage, screen, t.games.impostor.voteHelp);
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.impostor.voteTitle} />
			{help && <p className="text-muted">{help}</p>}
			<VoteOptions
				options={view.options}
				own={view.own}
				mine={view.mine}
				screen={screen}
				onVote={(option) => party.act({ type: "vote", option } satisfies ImpostorAction)}
			/>
			<Progress room={room} done={view.done} />
		</div>
	);
}

function RevealPhase({ view, room, stage, party, screen, me }: GameViewProps<Extract<ImpostorView, { phase: "reveal" }>>) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const [unmasked, setUnmasked] = useState(false);
	useEffect(() => {
		setUnmasked(false);
		const timer = window.setTimeout(() => {
			setUnmasked(true);
			sound.play(view.caught ? "caught" : "escaped");
			if (view.caught) celebrate(screen ? "big" : "small");
		}, 1600);
		return () => window.clearTimeout(timer);
	}, [view.caught, screen]);
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const maxVotes = Math.max(...view.options.map((o) => o.voters.length));
	// Voting order keeps the suspense; once unmasked, the answer everyone wants to see moves to the top.
	const options = unmasked ? [...view.options].sort((a, b) => Number(b.key === view.bot) - Number(a.key === view.bot)) : view.options;

	return (
		<div className="space-y-5">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<div className="grid text-center">
				<motion.p
					className={cx("display col-start-1 row-start-1 self-center text-3xl text-muted", screen && "text-5xl")}
					initial={false}
					animate={{ opacity: unmasked ? 0 : 1 }}
					transition={{ duration: 0.2 }}
					aria-hidden={unmasked}
				>
					{t.games.impostor.unmasking}
				</motion.p>
				<motion.div
					className="col-start-1 row-start-1"
					initial={{ scale: 0.6, opacity: 0 }}
					animate={unmasked ? { scale: 1, opacity: 1 } : { scale: 0.6, opacity: 0 }}
					transition={spec.motion.enter}
				>
					<h2 className={cx("text-balance text-5xl", screen && "text-7xl", view.caught ? "text-good" : "text-bot")}>
						{view.caught ? t.games.impostor.caught : t.games.impostor.escaped}
					</h2>
					{unmasked && myPoints > 0 && (
						<div className="mt-2">
							<PointsBadge points={myPoints} delay={1.2} />
						</div>
					)}
				</motion.div>
			</div>

			<div className={optionGrid(screen)}>
				{options.map((o, i) => {
					const bot = o.key === view.bot;
					const authors = o.authors.flatMap((id) => playerById(room, id) ?? []);
					const robotAward = !bot && o.voters.length === maxVotes && o.voters.length > 0 && !view.caught;
					return (
						<motion.div
							key={o.key}
							layout
							className={cx(
								"card p-4",
								screen && "p-6",
								unmasked && bot && "bg-bot text-on-bot",
								screen && unmasked && bot && "col-span-2",
							)}
							initial={{ opacity: 0, y: 20 }}
							animate={
								unmasked && bot
									? { opacity: 1, y: 0, scale: [1, 1.08, 1.04], rotate: spec.motion.tilt ? -2 : 0 }
									: { opacity: 1, y: 0, scale: 1 }
							}
							transition={{ ...spec.motion.enter, delay: unmasked ? 0 : i * 0.06 }}
						>
							<div className="flex items-start gap-3">
								<OptionKey letter={o.key} />
								<p className={cx("min-w-0 flex-1 break-words pt-1 text-lg", screen && (unmasked && bot ? "text-5xl" : "text-3xl"))}>
									{o.text}
								</p>
							</div>
							<div className="mt-3 flex flex-wrap items-center gap-2">
								{unmasked ? (
									bot ? (
										<Chip className="bg-on-bot text-bot">
											<ApertusMark className="h-[0.75em]" /> {modelLabel(room.model)}
										</Chip>
									) : (
										authors.map((author) => (
											<span key={author.id} className="flex items-center gap-1.5 text-sm screen:gap-2 screen:text-xl">
												<Avatar id={author.id} name={author.name} size={screen ? 36 : 24} /> {author.name}
											</span>
										))
									)
								) : null}
								{unmasked && !bot && o.voters.length === 0 && view.options.some((x) => x.voters.length > 0) && (
									<Chip tone="good">
										<Icon name="check" className="size-4" /> {t.games.impostor.trusted}
									</Chip>
								)}
								{robotAward && unmasked && (
									<Chip tone="bot">
										<Icon name="medal" className="size-4" /> {t.games.impostor.robotAward}
									</Chip>
								)}
								<AvatarStack room={room} ids={o.voters} drop size={screen ? 40 : 28} className="ml-auto" />
							</div>
						</motion.div>
					);
				})}
			</div>

			{unmasked && (
				<div className="space-y-3">
					<ApertusSays thinking={view.comment === null} model={room.model}>
						{view.comment && <Reveal text={pick(view.comment, locale)} />}
					</ApertusSays>
					{view.reason && view.reason !== "none" && (
						<p className="text-center text-muted text-sm screen:text-xl">
							<span className="label">{t.data.reasonsTitle}:</span> {t.reason[view.reason]}
						</p>
					)}
					<p className="text-center text-muted text-xs screen:text-base">{t.party.contributed}</p>
				</div>
			)}
			<FlagBar stage={stage} party={party} me={me} screen={screen} />
		</div>
	);
}
