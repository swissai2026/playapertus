import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { canton } from "../../shared/cantons";
import { APERTUS, type ImpostorAction, type ImpostorView } from "../../shared/games/impostor";
import { pick } from "../../shared/locale";
import { useLocale, useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Card, Chip, cx } from "../ui/core";
import { celebrate, Reveal } from "../ui/feedback";
import { Icon } from "../ui/icons";
import {
	AnswerForm,
	ApertusSays,
	type GameViewProps,
	OptionKey,
	PointsBadge,
	Progress,
	playerById,
	RoundBar,
	TypingDots,
	VoteOptions,
	Waiting,
} from "./kit";

export function Impostor(props: GameViewProps<ImpostorView>) {
	const { view } = props;
	useEffect(() => {
		sound.play(view.phase === "reveal" ? "reveal" : "phase");
	}, [view.phase]);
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
	const t = useT();
	const locale = useLocale();
	return (
		<Card tiltKey={view.prompt.en} className={cx("p-5", screen && "p-8")} title="SITUATION">
			<div className="mb-2 flex items-center gap-2">
				<Chip tone="accent">
					<Icon name="pin" className="size-4" /> {view.place.town}
				</Chip>
				{canton(view.place.canton).name !== view.place.town && <span className="label">{canton(view.place.canton).name}</span>}
			</div>
			<p className={cx("display text-2xl leading-tight sm:text-3xl", screen && "text-5xl")}>“{pick(view.prompt, locale)}”</p>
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
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.impostor.voteTitle} />
			<p className="text-muted">{t.games.impostor.voteHelp}</p>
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

function RevealPhase({ view, room, screen, me }: GameViewProps<Extract<ImpostorView, { phase: "reveal" }>>) {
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
	const options = unmasked ? [...view.options].sort((a, b) => Number(b.author === APERTUS) - Number(a.author === APERTUS)) : view.options;

	return (
		<div className="space-y-5">
			<motion.div
				className="text-center"
				initial={{ scale: 0.6, opacity: 0 }}
				animate={unmasked ? { scale: 1, opacity: 1 } : { scale: 0.6, opacity: 0 }}
				transition={spec.motion.enter}
			>
				<h2 className={cx("text-5xl", screen && "text-8xl", view.caught ? "text-good" : "text-bot")}>
					{view.caught ? t.games.impostor.caught : t.games.impostor.escaped}
				</h2>
				{myPoints > 0 && (
					<div className="mt-2">
						<PointsBadge points={myPoints} />
					</div>
				)}
			</motion.div>

			<div className={cx("grid gap-3", screen && "grid-cols-2 gap-5")}>
				{options.map((o, i) => {
					const bot = o.author === APERTUS;
					const author = bot ? null : playerById(room, o.author);
					const robotAward = !bot && o.voters.length === maxVotes && o.voters.length > 0 && !view.caught;
					return (
						<motion.div
							key={o.key}
							layout
							className={cx("card p-4", screen && "p-6", unmasked && bot && "bg-bot text-on-bot")}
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
								<p className={cx("flex-1 pt-1 text-lg", screen && "text-2xl")}>{o.text}</p>
							</div>
							<div className="mt-3 flex flex-wrap items-center gap-2">
								{unmasked ? (
									bot ? (
										<Chip className="bg-on-bot text-bot">
											<Icon name="bot" className="size-4" /> {t.party.apertus}
										</Chip>
									) : (
										author && (
											<span className="flex items-center gap-1.5 text-sm">
												<Avatar id={author.id} name={author.name} size={24} /> {author.name}
											</span>
										)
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
								<span className="ml-auto flex -space-x-2">
									{o.voters.map((id, j) => {
										const voter = playerById(room, id);
										return (
											<motion.span
												key={id}
												initial={{ scale: 0, y: -30 }}
												animate={{ scale: 1, y: 0 }}
												transition={{ ...spec.motion.snap, delay: 0.3 + j * 0.12 }}
											>
												<Avatar id={id} name={voter?.name ?? "?"} size={28} />
											</motion.span>
										);
									})}
								</span>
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
						<p className="text-center text-muted text-sm">
							<span className="label">{t.atlas.reasonsTitle}:</span> {t.reason[view.reason]}
						</p>
					)}
					<p className="text-center text-muted text-xs">{t.party.contributed}</p>
				</div>
			)}
		</div>
	);
}
