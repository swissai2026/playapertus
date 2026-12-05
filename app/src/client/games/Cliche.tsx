import { motion } from "motion/react";
import { useEffect } from "react";
import { canton } from "../../shared/cantons";
import type { ClicheAction, ClicheView } from "../../shared/games/cliche";
import { type LocalizedText, pick } from "../../shared/locale";
import { useFormat, useLocale, useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Card, Chip, cx } from "../ui/core";
import { Icon } from "../ui/icons";
import { AnswerForm, ApertusSays, type GameViewProps, PointsBadge, Progress, playerById, RoundBar, Waiting } from "./kit";

export function Cliche(props: GameViewProps<ClicheView>) {
	const { view } = props;
	useEffect(() => {
		sound.play(view.phase === "reveal" ? "reveal" : "phase");
	}, [view.phase]);
	switch (view.phase) {
		case "write":
			return <Write {...props} view={view} />;
		case "waiting":
			return (
				<div className="space-y-6">
					<Sentence prompt={view.prompt} canton={view.canton} screen={props.screen} />
					<ApertusSays thinking model={props.room.model} />
				</div>
			);
		case "reveal":
			return <RevealPhase {...props} view={view} />;
	}
}

/** The sentence with its blank drawn as a slot; `fill` drops a word into it. */
function Sentence({
	prompt,
	canton: code,
	screen,
	fill,
}: {
	prompt: LocalizedText;
	canton: ClicheView["canton"];
	screen: boolean;
	fill?: string;
}) {
	const locale = useLocale();
	const spec = useStyle();
	const [before, after = ""] = pick(prompt, locale).split("___");
	return (
		<Card tiltKey={prompt.en} className={cx("p-5", screen && "p-8")}>
			{code && (
				<Chip tone="accent" className="mb-3">
					<Icon name="pin" className="size-4" /> {canton(code).name}
				</Chip>
			)}
			<p className={cx("display text-2xl leading-snug sm:text-3xl", screen && "text-5xl")}>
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
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.cliche.title} />
			<Sentence prompt={view.prompt} canton={view.canton} screen={screen} />
			{screen || view.mine !== null ? (
				<Waiting title={screen ? null : undefined} />
			) : (
				<>
					<p className="text-muted">{t.games.cliche.writeHelp}</p>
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

function Players({ room, ids, size = 24 }: { room: GameViewProps<unknown>["room"]; ids: string[]; size?: number }) {
	return (
		<span className="flex -space-x-2">
			{ids.map((id) => (
				<Avatar key={id} id={id} name={playerById(room, id)?.name ?? "?"} size={size} />
			))}
		</span>
	);
}

function RevealPhase({ view, room, screen, me }: GameViewProps<Extract<ClicheView, { phase: "reveal" }>>) {
	const t = useT();
	const f = useFormat();
	const spec = useStyle();
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const top = Math.max(0.01, ...view.apertus.map((c) => c.probability));
	return (
		<div className="space-y-5">
			<Sentence prompt={view.prompt} canton={view.canton} screen={screen} fill={view.apertus[0]?.word} />
			{myPoints > 0 && (
				<div className="text-center">
					<PointsBadge points={myPoints} />
				</div>
			)}
			<div className={cx("grid gap-5", screen && "grid-cols-2")}>
				<section className="space-y-2">
					<h3 className="label flex items-center gap-2 text-bot">
						<Icon name="bot" className="size-4" /> {t.games.cliche.reveal}
					</h3>
					{view.apertus.map((c, i) => (
						<div key={c.word} className="card relative overflow-hidden px-4 py-3">
							<motion.div
								className="absolute inset-y-0 left-0 bg-bot/20"
								initial={{ width: 0 }}
								animate={{ width: `${(c.probability / top) * 100}%` }}
								transition={{ ...spec.motion.enter, delay: 0.2 + i * 0.12 }}
								aria-hidden
							/>
							<div className="relative flex items-center gap-3">
								<span className={cx("flex-1 font-bold text-lg", screen && "text-2xl")}>{c.word}</span>
								<Players room={room} ids={c.players} />
								<span className="w-14 text-right font-mono text-sm tabular-nums">{f.probability(c.probability)}</span>
							</div>
						</div>
					))}
				</section>
				<section className="space-y-2">
					<h3 className="label">{t.games.cliche.humans}</h3>
					{view.groups.map((g) => {
						const mine = me !== null && g.players.includes(me.id);
						return (
							<div key={g.text} className={cx("card flex items-center gap-3 px-4 py-3", mine && "ring-4 ring-pop")}>
								<span className={cx("flex-1 text-lg", screen && "text-2xl")}>{g.text}</span>
								<Players room={room} ids={g.players} />
								<span className="text-muted text-sm">
									{g.players.length > 1 ? t.games.cliche.sameAs(g.players.length - 1) : t.games.cliche.unique}
								</span>
							</div>
						);
					})}
				</section>
			</div>
		</div>
	);
}
