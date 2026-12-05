import { motion } from "motion/react";
import { Fragment, useEffect } from "react";
import { SAYING, type TelephoneAction, type TelephoneView } from "../../shared/games/telephone";
import { useT } from "../i18n";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Card, Chip, cx, DOT } from "../ui/core";
import { celebrate } from "../ui/feedback";
import { Icon } from "../ui/icons";
import {
	AnswerForm,
	ApertusSays,
	AvatarStack,
	FlagBar,
	type GameViewProps,
	OptionKey,
	PointsBadge,
	Progress,
	playerById,
	RoundBar,
	useHelp,
	VoteOptions,
	Waiting,
} from "./kit";

export function Telephone(props: GameViewProps<TelephoneView>) {
	const { view } = props;
	switch (view.phase) {
		case "write":
			return <Write {...props} view={view} />;
		case "travel":
			return <Travel {...props} view={view} />;
		case "match":
			return <Match {...props} view={view} />;
		case "reveal":
			return <RevealPhase {...props} view={view} />;
	}
}

/** A language code as a chip label; "other" is a language Apertus could not name. */
const stopLabel = (code: string | undefined) => (code === "other" ? "?" : code);

/** Language stops as chips with arrows: FR → DE → RM → EN. */
function Route({ route, active }: { route: string[]; active?: number }) {
	return (
		<div className="flex flex-wrap items-center gap-1" role="img" aria-label={route.map(stopLabel).join(" → ")}>
			{route.map((language, i) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: stops are positional; a language can appear twice
				<Fragment key={i}>
					{i > 0 && <Icon name="back" className="size-3 rotate-180 text-muted screen:size-5" />}
					<span className={cx("chip px-2 font-mono text-xs uppercase screen:text-lg", active === i && "bg-accent text-on-accent")}>
						{stopLabel(language)}
					</span>
				</Fragment>
			))}
		</div>
	);
}

function Write({ view, room, stage, party, screen, me }: GameViewProps<Extract<TelephoneView, { phase: "write" }>>) {
	const t = useT();
	const help = useHelp(stage, screen, t.games.telephone.writeHelp);
	const writer = me !== null && view.writers.includes(me.id);
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.telephone.writeTitle} />
			{help && <p className={cx("text-muted", screen && "text-2xl")}>{help}</p>}
			{screen || !writer || view.mine !== null ? (
				<Waiting title={screen ? null : undefined} />
			) : (
				<AnswerForm
					maxLength={140}
					placeholder={t.games.telephone.placeholder}
					onSend={(text) => party.act({ type: "write", text } satisfies TelephoneAction)}
				/>
			)}
			<Progress room={room} done={view.done} ids={view.writers} />
		</div>
	);
}

function Travel({ view, room, screen }: GameViewProps<Extract<TelephoneView, { phase: "travel" }>>) {
	const t = useT();
	const spec = useStyle();
	return (
		<div className="space-y-8 py-6">
			<div className="flex justify-center gap-3" aria-hidden>
				{["fr", "de", "it", "rm"].map((language, i) => (
					<motion.span
						key={language}
						className={cx("chip font-mono uppercase", screen && "text-2xl")}
						animate={{ y: [0, -14, 0] }}
						transition={{
							duration: 1.2,
							repeat: Number.POSITIVE_INFINITY,
							delay: i * 0.2,
							ease: spec.motion.tilt ? "easeInOut" : "linear",
						}}
					>
						{language}
					</motion.span>
				))}
			</div>
			<p className={cx("text-center", screen ? "text-4xl" : "text-xl")} role="status">
				{t.games.telephone.travelling(view.arrived, view.total)}
			</p>
			<div className="mx-auto h-3 max-w-md overflow-hidden rounded-pill bg-raised">
				<motion.div
					className="h-full bg-accent"
					animate={{ width: `${(view.arrived / Math.max(1, view.total)) * 100}%` }}
					transition={spec.motion.enter}
				/>
			</div>
			<ApertusSays thinking model={room.model} />
		</div>
	);
}

/** The text that came out, the thing everyone puzzles over. */
function Result({ text, route, screen }: { text: string; route: string[]; screen: boolean }) {
	const t = useT();
	return (
		<Card tiltKey={text} className={cx("space-y-3 p-5", screen && "p-8")}>
			<div className="space-y-2">
				<span className="label block">{t.games.telephone.result}</span>
				<Route route={route} active={route.length - 1} />
			</div>
			<p className={cx("display leading-snug", screen ? "text-5xl" : "text-2xl sm:text-3xl")}>“{text}”</p>
		</Card>
	);
}

function Match({ view, room, stage, party, screen, me }: GameViewProps<Extract<TelephoneView, { phase: "match" }>>) {
	const t = useT();
	const author = me?.id === view.author;
	const matchers = room.players.filter((p) => p.connected && p.id !== view.author).map((p) => p.id);
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.telephone.matchTitle} />
			<Result text={view.result} route={view.route} screen={screen} />
			{author ? (
				<Waiting title={null}>{t.games.telephone.yours}</Waiting>
			) : (
				<VoteOptions
					options={view.options}
					own={view.own}
					mine={view.mine}
					screen={screen}
					onVote={(option) => party.act({ type: "match", option } satisfies TelephoneAction)}
				/>
			)}
			<Progress room={room} done={view.done} ids={matchers} />
		</div>
	);
}

function RevealPhase({ view, room, stage, party, screen, me }: GameViewProps<Extract<TelephoneView, { phase: "reveal" }>>) {
	const t = useT();
	const spec = useStyle();
	const author = view.author === SAYING ? null : playerById(room, view.author);
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const stepDelay = 0.45;
	const answer = view.options.find((o) => o.key === view.answer);
	const others = view.options.filter((o) => o.key !== view.answer && o.voters.length > 0);
	useEffect(() => {
		if (!view.survived) return;
		const timer = window.setTimeout(() => celebrate(screen ? "big" : "small"), view.chain.length * stepDelay * 1000);
		return () => window.clearTimeout(timer);
	}, [view.survived, view.chain.length, screen]);

	return (
		<div className="space-y-5">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<h2 className={cx("text-center text-4xl", screen && "text-6xl", view.survived ? "text-good" : "text-bot")}>
				{view.survived ? t.games.telephone.survived : t.games.telephone.lost}
			</h2>
			{myPoints > 0 && (
				<div className="text-center">
					<PointsBadge points={myPoints} />
				</div>
			)}
			<ol className={cx("relative", screen ? "grid grid-cols-2 gap-3" : "space-y-3 border-line border-l-4 pl-5")}>
				{view.chain.map((text, i) => {
					const first = i === 0;
					const last = i === view.chain.length - 1;
					return (
						<motion.li
							// biome-ignore lint/suspicious/noArrayIndexKey: stops are positional; a language can appear twice
							key={i}
							className={cx("card p-4 screen:p-6", first && "ring-4 ring-good", last && "bg-raised")}
							initial={{ opacity: 0, x: -spec.motion.distance }}
							animate={{ opacity: 1, x: 0 }}
							transition={{ ...spec.motion.enter, delay: i * stepDelay }}
						>
							<div className="mb-1 flex flex-wrap items-center gap-2">
								<span className="chip font-mono text-xs uppercase screen:text-lg">{stopLabel(view.route[i])}</span>
								{first && (
									<span className="label flex items-center gap-1.5 screen:gap-2">
										{t.games.telephone.original}
										{DOT}
										{author ? (
											<>
												<Avatar id={author.id} name={author.name} size={screen ? 32 : 20} /> {author.name}
											</>
										) : (
											t.games.telephone.saying
										)}
									</span>
								)}
								{last && <span className="label">{t.games.telephone.result}</span>}
							</div>
							<p className={screen ? "text-3xl" : "text-lg"} lang={view.route[i] === "other" ? undefined : view.route[i]}>
								{text}
							</p>
						</motion.li>
					);
				})}
			</ol>
			<motion.div
				className="space-y-2 screen:[zoom:1.4]"
				initial={{ opacity: 0 }}
				animate={{ opacity: 1 }}
				transition={{ delay: view.chain.length * stepDelay }}
			>
				{answer && (
					<div className="card flex items-center gap-3 bg-good px-4 py-3 text-on-good">
						<OptionKey letter={answer.key} />
						<Icon name="check" className="size-5 shrink-0" />
						<span className="min-w-0 flex-1 truncate">{answer.text}</span>
						<AvatarStack room={room} ids={answer.voters} />
						<Chip className="bg-bg text-good">{t.games.telephone.matched}</Chip>
					</div>
				)}
				{others.map((o) => (
					<div key={o.key} className="card flex items-center gap-3 px-4 py-3">
						<OptionKey letter={o.key} />
						<span className="min-w-0 flex-1 truncate text-muted">{o.text}</span>
						<AvatarStack room={room} ids={o.voters} />
					</div>
				))}
			</motion.div>
			<FlagBar stage={stage} party={party} me={me} screen={screen} />
		</div>
	);
}
