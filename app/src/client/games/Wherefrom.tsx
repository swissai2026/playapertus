import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { CANTONS, type CantonCode } from "../../shared/cantons";
import type { WherefromAction, WherefromView } from "../../shared/games/wherefrom";
import { type LocalizedText, pick } from "../../shared/locale";
import { useCantonName, useLocale, useT } from "../i18n";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Avatar } from "../ui/Avatar";
import { Button, Card, cx, DOT } from "../ui/core";
import { celebrate } from "../ui/feedback";
import { cantonCentroid, type MapPin, SwissMap } from "../viz/SwissMap";
import {
	AnswerForm,
	ApertusSays,
	FlagBar,
	type GameViewProps,
	PointsBadge,
	Progress,
	playerById,
	RoundBar,
	TypingDots,
	useHelp,
	Waiting,
} from "./kit";

export function Wherefrom(props: GameViewProps<WherefromView>) {
	const { view } = props;
	switch (view.phase) {
		case "write":
			return <Write {...props} view={view} />;
		case "guess":
			return <Guess {...props} view={view} />;
		case "reveal":
			return <RevealPhase {...props} view={view} />;
	}
}

function Prompt({ prompt, screen }: { prompt: LocalizedText; screen: boolean }) {
	const locale = useLocale();
	return (
		<Card tiltKey={prompt.en} className={cx("p-5", screen && "p-8")}>
			<p className={cx("display leading-tight", screen ? "text-5xl" : "text-2xl sm:text-3xl")}>“{pick(prompt, locale)}”</p>
		</Card>
	);
}

/** The subject's answer as a chat bubble, the thing everyone reads closely. */
function Said({
	room,
	subject,
	answer,
	screen,
}: {
	room: GameViewProps<unknown>["room"];
	subject: string;
	answer: string;
	screen: boolean;
}) {
	const player = playerById(room, subject);
	return (
		<div className="flex items-end gap-3">
			<Avatar id={subject} name={player?.name ?? "?"} size={screen ? 72 : 48} />
			<motion.p
				className={cx("card rounded-bl-none px-4 py-3", screen ? "px-6 py-4 text-4xl" : "text-xl")}
				initial={{ opacity: 0, scale: 0.8, x: -10 }}
				animate={{ opacity: 1, scale: 1, x: 0 }}
				lang="und"
			>
				{answer}
			</motion.p>
		</div>
	);
}

function Write({ view, room, stage, party, screen, me }: GameViewProps<Extract<WherefromView, { phase: "write" }>>) {
	const t = useT();
	const help = useHelp(stage, screen, t.games.wherefrom.writeHelp);
	const mine = me?.id === view.subject;
	const name = playerById(room, view.subject)?.name ?? "?";
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={mine ? t.games.wherefrom.title : undefined} />
			<Prompt prompt={view.prompt} screen={screen} />
			{mine ? (
				<>
					{help && <p className="text-muted">{help}</p>}
					<AnswerForm
						maxLength={160}
						placeholder={t.games.impostor.writePlaceholder}
						onSend={(text) => party.act({ type: "write", text } satisfies WherefromAction)}
					/>
				</>
			) : (
				<div className={cx("flex items-center justify-center gap-3 py-6 text-muted", screen && "text-3xl")}>
					<Avatar id={view.subject} name={name} size={screen ? 64 : 40} />
					<TypingDots /> {t.games.wherefrom.writing(name)}
				</div>
			)}
		</div>
	);
}

function Guess({ view, room, stage, party, screen, me }: GameViewProps<Extract<WherefromView, { phase: "guess" }>>) {
	const cantonName = useCantonName();
	const locale = useLocale();
	const t = useT();
	const name = playerById(room, view.subject)?.name ?? "?";
	const subject = me?.id === view.subject;
	const [choice, setChoice] = useState<CantonCode | null>(view.mine);
	const locked = view.mine !== null && view.mine === choice;
	const guessers = room.players.filter((p) => p.connected && p.id !== view.subject).map((p) => p.id);
	const choose = (code: CantonCode) => {
		sound.play("tap");
		setChoice(code);
	};
	if (screen) {
		return (
			<div className="space-y-4">
				<RoundBar stage={stage} party={party} me={me} title={t.games.wherefrom.guessTitle(name)} />
				<div className="grid grid-cols-2 items-center gap-10">
					<SwissMap ariaLabel={t.games.wherefrom.guessHelp} zoomable={false} />
					<div className="space-y-10">
						<Said room={room} subject={view.subject} answer={view.answer} screen />
						<Progress room={room} done={view.done} ids={guessers} />
					</div>
				</div>
			</div>
		);
	}
	return (
		<div className="space-y-4">
			<RoundBar stage={stage} party={party} me={me} title={t.games.wherefrom.guessTitle(name)} />
			<Said room={room} subject={view.subject} answer={view.answer} screen={false} />
			{subject ? (
				<>
					<Waiting title={null}>{t.games.wherefrom.yourTurn}</Waiting>
					<SwissMap ariaLabel={t.games.wherefrom.guessHelp} zoomable />
				</>
			) : (
				<>
					<p className="text-muted">{t.games.wherefrom.guessHelp}</p>
					<div className="space-y-4 short:grid short:grid-cols-2 short:items-start short:gap-4 short:space-y-0">
						<SwissMap
							ariaLabel={t.games.wherefrom.guessHelp}
							onSelect={choose}
							selected={choice}
							fill={(c) => (c === choice ? "var(--s-accent)" : null)}
							labels
							zoomable
							className="short:order-2"
						/>
						<div className="space-y-4 short:order-1">
							<label className="flex flex-col gap-1">
								<span className="label">{t.games.wherefrom.pickList}</span>
								<select
									className="field py-3"
									value={choice ?? ""}
									onChange={(e) => e.target.value && choose(e.target.value as CantonCode)}
								>
									<option value="" disabled>
										—
									</option>
									{[...CANTONS]
										.sort((a, b) => cantonName(a.code).localeCompare(cantonName(b.code), locale))
										.map((c) => (
											<option key={c.code} value={c.code}>
												{cantonName(c.code)}
											</option>
										))}
								</select>
							</label>
							<Button
								size="lg"
								className="w-full"
								disabled={!choice || locked}
								cue="submit"
								onClick={() => choice && party.act({ type: "guess", canton: choice } satisfies WherefromAction)}
							>
								{choice ? `${t.games.wherefrom.lockIn}: ${cantonName(choice)}` : t.games.wherefrom.lockIn}
							</Button>
						</div>
					</div>
				</>
			)}
			<Progress room={room} done={view.done} ids={guessers} />
		</div>
	);
}

function RevealPhase({ view, room, stage, party, screen, me }: GameViewProps<Extract<WherefromView, { phase: "reveal" }>>) {
	const cantonName = useCantonName();
	const t = useT();
	const spec = useStyle();
	const name = playerById(room, view.subject)?.name ?? "?";
	const myPoints = me ? (view.points[me.id] ?? 0) : 0;
	const best = Math.max(0, ...view.guesses.map((g) => g.points));
	const beatApertus =
		me !== null && view.apertus !== null && (view.guesses.find((g) => g.player === me.id)?.points ?? -1) > view.apertus.points;
	useEffect(() => {
		if (best === 100) celebrate(screen ? "big" : "small");
	}, [best, screen]);

	const at = (code: CantonCode, i: number): [number, number] => {
		const [x, y] = cantonCentroid(code);
		return [x + (i % 3) * 10 - 10, y + Math.floor(i / 3) * 10];
	};
	const target = cantonCentroid(view.canton);
	// The answer goes first so guesses that land on it stay visible on top.
	const pins: MapPin[] = [
		{ id: "truth", at: target, tone: "good", size: 18, label: cantonName(view.canton) },
		...view.guesses.map((g, i) => ({ id: g.player, at: at(g.canton, i), tone: "pop" as const, size: 10 })),
		...(view.apertus
			? [
					{
						id: "apertus",
						at: at(view.apertus.canton, view.guesses.length),
						tone: "bot" as const,
						size: 12,
						label: t.party.apertus,
						labelAt: "below" as const,
					},
				]
			: []),
	];
	const links = [
		...view.guesses.filter((g) => g.km > 0).map((g, i) => ({ from: at(g.canton, i), to: target, tone: "pop" as const })),
		...(view.apertus && view.apertus.km > 0
			? [{ from: at(view.apertus.canton, view.guesses.length), to: target, tone: "bot" as const }]
			: []),
	];
	const rows = [...view.guesses].sort((a, b) => b.points - a.points);

	return (
		<div className="space-y-5">
			{!screen && <RoundBar stage={stage} party={party} me={me} />}
			<h2 className={cx("text-center text-4xl", screen && "text-6xl")}>{t.games.wherefrom.from(name, cantonName(view.canton))}</h2>
			<Said room={room} subject={view.subject} answer={view.answer} screen={screen} />
			<div className="text-center">
				{myPoints > 0 && <PointsBadge points={myPoints} />}{" "}
				{beatApertus && <span className="chip bg-good text-on-good">{t.games.wherefrom.beatApertus}</span>}
			</div>
			<div className={cx(screen && "grid grid-cols-[minmax(0,5fr)_minmax(0,4fr)] items-start gap-8")}>
				<SwissMap
					ariaLabel={t.games.wherefrom.from(name, cantonName(view.canton))}
					pins={pins}
					links={links}
					fill={(c) => (c === view.canton ? "var(--s-good)" : null)}
					zoomable={!screen}
				/>
				<div className="mt-4 space-y-3">
					{view.apertus && (
						<ApertusSays model={room.model}>
							<p>
								{t.games.wherefrom.apertusGuess} <strong>{cantonName(view.apertus.canton)}</strong>
								{DOT}
								{view.apertus.km === 0 ? t.games.wherefrom.bullseye : t.games.wherefrom.distance(view.apertus.km)}
							</p>
							{view.apertus.clues && <p className="mt-1 text-muted text-sm screen:text-lg">{view.apertus.clues}</p>}
						</ApertusSays>
					)}
					{rows.map((g, i) => {
						const player = playerById(room, g.player);
						return (
							<motion.div
								key={g.player}
								className="card flex items-center gap-3 px-4 py-2 screen:px-5 screen:py-3"
								initial={{ opacity: 0, x: -spec.motion.distance }}
								animate={{ opacity: 1, x: 0 }}
								transition={{ ...spec.motion.enter, delay: 0.4 + i * 0.1 }}
							>
								<Avatar id={g.player} name={player?.name ?? "?"} size={screen ? 48 : 32} />
								<span className="min-w-0 flex-1">
									<span className="block truncate font-bold screen:text-2xl">{player?.name}</span>
									<span className="block truncate text-muted text-sm screen:text-lg">
										{cantonName(g.canton)}
										{DOT}
										{g.km === 0 ? t.games.wherefrom.bullseye : t.games.wherefrom.distance(g.km)}
									</span>
								</span>
								<span className="display w-12 text-right screen:w-20 screen:text-3xl">+{g.points}</span>
							</motion.div>
						);
					})}
				</div>
			</div>
			<FlagBar stage={stage} party={party} me={me} screen={screen} />
		</div>
	);
}
