import { motion } from "motion/react";
import type { ClicheAction, ClicheView } from "../../shared/games/cliche";
import { languageLabel, useCantonName, useFormat, useLocale, useT } from "../i18n";
import { useStyle } from "../styles/StyleProvider";
import { Card, Chip, cx } from "../ui/core";
import { Icon } from "../ui/icons";
import {
	AnswerForm,
	ApertusSays,
	AvatarStack,
	FlagBar,
	type GameViewProps,
	ModelTag,
	PointsBadge,
	Progress,
	RoundBar,
	Waiting,
} from "./kit";

export function Cliche(props: GameViewProps<ClicheView>) {
	const { view } = props;
	switch (view.phase) {
		case "write":
			return <Write {...props} view={view} />;
		case "waiting":
			return (
				<div className="space-y-6">
					<Sentence view={view} screen={props.screen} />
					<ApertusSays thinking model={props.room.model} />
				</div>
			);
		case "reveal":
			return <RevealPhase {...props} view={view} />;
	}
}

/** The sentence with its blank drawn as a slot; `fill` drops a word into it. */
function Sentence({ view, screen, fill }: { view: ClicheView; screen: boolean; fill?: string }) {
	const cantonName = useCantonName();
	const spec = useStyle();
	const code = view.canton;
	const [before, after = ""] = view.sentence.split("___");
	return (
		<Card tiltKey={view.sentence} className={cx("p-5", screen && "p-8")}>
			{code && (
				<Chip tone="accent" className="mb-3">
					<Icon name="pin" className="size-4" /> {cantonName(code)}
				</Chip>
			)}
			<p lang={view.lang} className={cx("display leading-snug", screen ? "text-5xl" : "text-2xl sm:text-3xl")}>
				{before}
				<span className="inline-block min-w-[4ch] border-current border-b-4 px-1 text-center align-baseline">
					{fill ? (
						<motion.span
							className="inline-block text-bot"
							initial={{ y: -20, opacity: 0 }}
							animate={{ y: 0, opacity: 1 }}
							transition={spec.motion.snap}
						>
							{fill}
						</motion.span>
					) : (
						" "
					)}
				</span>
				{after}
			</p>
		</Card>
	);
}

function Write({ view, room, stage, party, screen, me }: GameViewProps<Extract<ClicheView, { phase: "write" }>>) {
	const t = useT();
	const locale = useLocale();
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.cliche.title} />
			<Sentence view={view} screen={screen} />
			{screen || view.mine !== null ? (
				<Waiting title={screen ? null : undefined} />
			) : (
				<>
					<p className="text-muted">
						{t.games.cliche.writeHelp}
						{view.lang !== locale && ` ${t.games.cliche.answerIn(languageLabel(view.lang, locale))}`}
					</p>
					<AnswerForm
						maxLength={40}
						placeholder={t.games.cliche.placeholder}
						onSend={(text) => party.act({ type: "write", text } satisfies ClicheAction)}
					/>
				</>
			)}
			<Progress room={room} done={view.done} />
		</div>
	);
}

function RevealPhase({ view, room, stage, party, screen, me }: GameViewProps<Extract<ClicheView, { phase: "reveal" }>>) {
	const t = useT();
	const f = useFormat();
	const spec = useStyle();
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const top = Math.max(0.01, ...view.apertus.map((c) => c.probability));
	return (
		<div className="space-y-5">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<Sentence view={view} screen={screen} fill={view.apertus[0]?.word} />
			{myPoints > 0 && (
				<div className="text-center">
					<PointsBadge points={myPoints} />
				</div>
			)}
			{/* Side by side, each list is a subgrid: both headings share a row, so both lists start level. */}
			<div className={cx("grid gap-5", screen && "grid-cols-2 gap-y-2")}>
				<section className={cx("grid gap-2", screen && "row-span-2 grid-rows-subgrid")}>
					<h3 className="label flex flex-wrap items-center gap-2 text-bot">
						{t.games.cliche.reveal}
						<ModelTag model={room.model} />
					</h3>
					<div className="space-y-2">
						{view.apertus.length === 0 && <p className="text-muted">{t.games.cliche.noApertus}</p>}
						{view.apertus.map((c, i) => (
							<div key={c.word} className="card relative overflow-hidden px-4 py-3 screen:px-6 screen:py-5">
								<motion.div
									className="absolute inset-y-0 left-0 bg-bot/20"
									initial={{ width: 0 }}
									animate={{ width: `${(c.probability / top) * 100}%` }}
									transition={{ ...spec.motion.enter, delay: 0.2 + i * 0.12 }}
									aria-hidden
								/>
								<div className="relative flex items-center gap-3">
									<span className={cx("flex-1 font-bold", screen ? "text-2xl" : "text-lg")}>{c.word}</span>
									<AvatarStack size={screen ? 40 : 24} room={room} ids={c.players} />
									<span className="w-14 text-right font-mono text-sm tabular-nums screen:w-24 screen:text-2xl">
										{f.probability(c.probability)}
									</span>
								</div>
							</div>
						))}
					</div>
				</section>
				<section className={cx("grid gap-2", screen && "row-span-2 grid-rows-subgrid")}>
					<h3 className="label flex items-center">{t.games.cliche.humans}</h3>
					<div className="space-y-2">
						{view.groups.map((g) => {
							const mine = me !== null && g.players.includes(me.id);
							return (
								<div
									key={g.text}
									className={cx("card flex items-center gap-3 px-4 py-3 screen:px-6 screen:py-5", mine && "ring-4 ring-pop")}
								>
									<span className={cx("flex-1", screen ? "text-2xl" : "text-lg")}>{g.text}</span>
									<AvatarStack size={screen ? 40 : 24} room={room} ids={g.players} />
									<span className="text-muted text-sm screen:text-xl">
										{g.players.length > 1 ? t.games.cliche.sameAs(g.players.length - 1) : t.games.cliche.unique}
									</span>
								</div>
							);
						})}
					</div>
				</section>
			</div>
			<FlagBar stage={stage} party={party} me={me} screen={screen} />
		</div>
	);
}
