import { getRouteApi, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { memo, Suspense, useEffect, useRef, useState } from "react";
import { GAME_IDS, GAMES, type GameId } from "../../shared/games";
import { LEVELS, type Level } from "../../shared/levels";
import { pick } from "../../shared/locale";
import { knownModel, MODEL_SIZES, MODEL_VERSIONS, type ModelSize, type ModelVersion, modelOf, parseModel } from "../../shared/models";
import type { PlayerView, RoomView } from "../../shared/protocol";
import { BOARD_PHASE, isRoomCode, startProblem } from "../../shared/protocol";
import { Art, GameArt } from "../art/scenes";
import { GAME_VIEWS, preloadGameViews } from "../games";
import { ExampleRound } from "../games/ExampleRound";
import { Intro } from "../games/Intro";
import { DOCK_CLEARANCE, ModelTag, PhaseHint, ReactionDock, ReactionLayer, ScreenContext } from "../games/kit";
import { Podium } from "../games/Podium";
import { Scoreboard } from "../games/Scoreboard";
import { LocaleScope, useLocale, useT } from "../i18n";
import { useMedia } from "../lib/media";
import { type PartyHandle, useParty } from "../lib/party";
import { getSettings, setAutoMusic } from "../lib/settings";
import { sound } from "../sound/engine";
import { type Moment, moodFor, nextMoodChange, tensionWindow, timeLeft } from "../sound/schedule";
import { useBorrowedLook, useStyle } from "../styles/StyleProvider";
import { Avatar, AvatarHues } from "../ui/Avatar";
import { GROUND } from "../ui/Backdrop";
import { Button, Card, Chip, cx, DOT, FitHeight, Label, Segmented, Spinner, Swap } from "../ui/core";
import { CountUp, QrCode, Toast } from "../ui/feedback";
import { ApertusMark, Icon } from "../ui/icons";
import { ProfileSheet } from "../ui/ProfileSheet";
import { SettingsSheet, Shell } from "../ui/Shell";

const route = getRouteApi("/p/$code");

export default function PartyPage() {
	const code = route.useParams({ select: (p) => p.code.toUpperCase() });
	const screen = route.useSearch({ select: (s) => s.screen === true });
	const [onboarded, setOnboarded] = useState(() => screen || getSettings().onboarded);
	// Views fetched on demand come in once the page has settled, well before a game needs them.
	useEffect(() => {
		const timer = window.setTimeout(preloadGameViews, 2000);
		return () => window.clearTimeout(timer);
	}, []);
	if (!isRoomCode(code)) return <BadCode />;
	if (!onboarded) return <Onboard code={code} onDone={() => setOnboarded(true)} />;
	return <Party code={code} screen={screen} />;
}

function Onboard({ code, onDone }: { code: string; onDone: () => void }) {
	return (
		<Shell bare>
			<ProfileSheet open code={code} onClose={() => getSettings().onboarded && onDone()} />
		</Shell>
	);
}

/** A way out for a link or code that cannot be a party. */
function Stuck({ title, help, retry = false }: { title: string; help: string; retry?: boolean }) {
	const t = useT();
	return (
		<Shell>
			<Card className="mx-auto mt-10 max-w-md space-y-4 p-8 text-center">
				<h1 className="text-3xl">{title}</h1>
				<p className="text-lg">{help}</p>
				<div className="grid gap-2">
					{retry && (
						<Button size="lg" onClick={() => window.location.reload()}>
							{t.common.retry}
						</Button>
					)}
					<Link to="/" className={cx("btn", retry ? "btn-plain" : "btn-primary", "min-h-12")}>
						{t.notFound.home}
					</Link>
				</div>
			</Card>
		</Shell>
	);
}

function BadCode() {
	const t = useT();
	return <Stuck title={t.party.badCode} help={t.party.badCodeHelp} />;
}

/** The spinner while the first room view arrives; after a few seconds it says what to do instead. */
function Connecting() {
	const t = useT();
	const [slow, setSlow] = useState(false);
	useEffect(() => {
		const id = window.setTimeout(() => setSlow(true), 8000);
		return () => window.clearTimeout(id);
	}, []);
	if (slow) return <Stuck title={t.party.unreachable} help={t.party.unreachableHelp} retry />;
	return (
		<div className="grid min-h-dvh place-items-center text-accent-ink">
			<Spinner />
			<span className="sr-only">{t.common.loading}</span>
		</div>
	);
}

function Party({ code, screen }: { code: string; screen: boolean }) {
	const t = useT();
	const { room, connection, error, reactions, party } = useParty(code, screen ? "screen" : "player");
	const me = room?.players.find((p) => p.id === room.you) ?? null;
	usePlayerSounds(room);
	useBorrowedLook(screen ? (room?.look ?? null) : null);

	useEffect(() => {
		document.documentElement.dataset.view = screen ? "screen" : "phone";
		return () => {
			delete document.documentElement.dataset.view;
		};
	}, [screen]);

	if (error === "kicked") {
		return (
			<Shell>
				<Card className="mx-auto mt-10 max-w-md p-8 text-center">
					<p className="text-xl">{t.party.kicked}</p>
					<Link to="/" className="btn btn-primary mt-6">
						{t.notFound.home}
					</Link>
				</Card>
			</Shell>
		);
	}

	const toast =
		connection === "offline" ? t.party.offline : connection === "closed" && room ? t.party.reconnecting : error ? t.common.error : null;

	return (
		<Shell bare>
			<Toast message={toast} />
			<ReactionLayer feed={reactions} room={room} />
			{!room ? (
				<Connecting />
			) : screen ? (
				<LocaleScope locale={room.locale}>
					<AvatarHues ids={room.players.map((p) => p.id)}>
						<ScreenLayout room={room} party={party} />
					</AvatarHues>
				</LocaleScope>
			) : (
				<AvatarHues ids={room.players.map((p) => p.id)}>
					<PhoneLayout room={room} party={party} me={me} />
				</AvatarHues>
			)}
		</Shell>
	);
}

/** Join and leave sounds for everyone in the room. */
function usePlayerSounds(room: RoomView | null) {
	const seen = useRef<Set<string> | null>(null);
	useEffect(() => {
		if (!room) return;
		const now = new Set(room.players.filter((p) => p.connected).map((p) => p.id));
		if (seen.current) {
			for (const id of now) if (!seen.current.has(id)) sound.play("join");
			for (const id of seen.current) if (!now.has(id)) sound.play("leave");
		}
		seen.current = now;
	}, [room]);
}

function stageKey(room: RoomView): string {
	const s = room.stage;
	if (s.kind !== "game") return s.kind;
	return `${s.game}-${s.round}-${s.phase}`;
}

/**
 * The room drives the sound: a cue for each new phase, the music mood for each
 * moment (tension on the last seconds of a timed phase, ending on the real
 * deadline), and the time's-up cue. The big screen and the host play music by
 * default; other phones stay quiet.
 */
function usePhaseSound(room: RoomView, skew: number, musicByDefault: boolean) {
	useEffect(() => {
		setAutoMusic(musicByDefault);
		return () => setAutoMusic(false);
	}, [musicByDefault]);
	useEffect(() => () => sound.setMood("lobby"), []);

	const stage = room.stage;
	const game = stage.kind === "game" ? stage : null;
	const key = stageKey(room);
	const phase = game?.phase ?? null;
	const duration = game?.duration ?? null;
	const deadline = game?.deadline ?? null;

	// The reveal and the scoreboard bring their own sounds.
	const quiet = phase === "reveal" || phase === BOARD_PHASE;
	// biome-ignore lint/correctness/useExhaustiveDependencies: `key` marks the moment the phase begins
	useEffect(() => {
		if (phase && !quiet) sound.play("phase");
	}, [key]);

	const entered = useRef({ key, at: Date.now() });
	const kind = stage.kind;
	useEffect(() => {
		if (entered.current.key !== key) entered.current = { key, at: Date.now() };
		const moment: Moment =
			kind === "game" && phase !== null
				? { kind: "game", phase, duration }
				: kind === "podium"
					? { kind: "podium" }
					: kind === "intro"
						? { kind: "intro" }
						: { kind: "lobby" };
		let timer = 0;
		const update = () => {
			const left = timeLeft(moment.kind === "game" ? deadline : null, Date.now(), skew);
			const since = Date.now() - entered.current.at;
			const mood = moodFor(moment, left, since);
			sound.setMood(mood, mood === "tension" && left !== null ? { msLeft: left, windowMs: tensionWindow(duration) } : undefined);
			const wait = nextMoodChange(moment, left, since);
			if (wait !== null) timer = window.setTimeout(update, wait + 20);
		};
		update();
		return () => window.clearTimeout(timer);
	}, [key, kind, phase, duration, deadline, skew]);

	useEffect(() => {
		const left = timeLeft(phase && !quiet ? deadline : null, Date.now(), skew);
		if (left === null || left <= 0) return;
		const timer = window.setTimeout(() => sound.play("timeup"), left);
		return () => window.clearTimeout(timer);
	}, [phase, quiet, deadline, skew]);
}

function StageContent({ room, party, me, screen }: { room: RoomView; party: PartyHandle; me: PlayerView | null; screen: boolean }) {
	const stage = room.stage;
	usePhaseSound(room, party.skew, screen || me?.host === true);
	if (stage.kind === "lobby") return screen ? <ScreenLobby room={room} /> : <Lobby room={room} party={party} me={me} />;
	if (stage.kind === "podium") return <Podium room={room} stage={stage} party={party} me={me} screen={screen} />;
	if (stage.kind === "intro") return <Intro room={room} stage={stage} party={party} me={me} screen={screen} />;
	if (stage.board) return <Scoreboard room={room} stage={stage} board={stage.board} party={party} me={me} screen={screen} />;
	const View = GAME_VIEWS[stage.game];
	if (!stage.view) return <Spinner />;
	return (
		<>
			{stage.round === 1 && <PhaseHint game={stage.game} phase={stage.phase} screen={screen} />}
			<Suspense fallback={<Spinner />}>
				<View view={stage.view} room={room} stage={stage} party={party} screen={screen} me={me} />
			</Suspense>
		</>
	);
}

function PhoneLayout({ room, party, me }: { room: RoomView; party: PartyHandle; me: PlayerView | null }) {
	const t = useT();
	const [settings, setSettings] = useState(false);
	const [profile, setProfile] = useState(false);
	const laptop = useMedia("(min-width: 64rem)");
	const docked = room.stage.kind === "game" || room.stage.kind === "podium";
	return (
		// On a laptop the game keeps its phone-sized column, and a rail beside it shows the way in and the scores.
		<div
			className={cx(
				"mx-auto max-w-xl lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,40rem)_20rem] lg:justify-center lg:gap-10 lg:px-8",
				docked && DOCK_CLEARANCE,
			)}
		>
			<div
				className={cx(
					"flex min-h-dvh min-w-0 flex-col px-4 pt-3 short:pt-2 lg:px-0",
					(room.stage.kind === "lobby" || room.stage.kind === "intro") && "pb-6",
				)}
			>
				<header className="mb-4 flex items-center gap-2 short:mb-2">
					<Link to="/" className="btn btn-ghost min-w-11 px-2 text-sm" aria-label={t.party.leave}>
						<Icon name="back" />
					</Link>
					<span className="chip font-mono tracking-widest">{room.code}</span>
					<span className="mr-auto" />
					{me && (
						<button type="button" onClick={() => setProfile(true)} className="flex min-h-11 items-center gap-2">
							<span className="sr-only">{t.profile.edit}</span>
							<span className="font-bold">
								<CountUp value={me.score} />
							</span>
							<Avatar id={me.id} name={me.name} size={36} />
						</button>
					)}
					<button
						type="button"
						className="btn btn-plain min-w-11 px-2.5 py-2 text-sm"
						onClick={() => setSettings(true)}
						aria-label={t.nav.settings}
					>
						<Icon name="settings" />
					</button>
				</header>
				<Swap id={stageKey(room)} className="flex-1">
					<StageContent room={room} party={party} me={me} screen={false} />
				</Swap>
				{docked && <ReactionDock party={party} />}
				<SettingsSheet open={settings} onClose={() => setSettings(false)} />
				<ProfileSheet open={profile} onClose={() => setProfile(false)} />
			</div>
			{laptop && (
				<aside className="sticky top-3 space-y-4 self-start pt-16">
					<InviteCard room={room} qr={room.stage.kind !== "game"} />
					{room.stage.kind !== "lobby" && <Roster room={room} />}
				</aside>
			)}
		</div>
	);
}

function joinUrl(code: string): string {
	return `${window.location.origin}/p/${code}`;
}

function ScreenLayout({ room, party }: { room: RoomView; party: PartyHandle }) {
	const spec = useStyle();
	const playing = room.stage.kind === "game";
	return (
		<ScreenContext value={true}>
			<div
				lang={room.locale}
				style={{ paddingBottom: GROUND[spec.shell] }}
				className="grid h-dvh grid-cols-[1fr_20rem] grid-rows-[minmax(0,1fr)] gap-8 p-8 tv:grid-cols-[1fr_24rem] tv:p-10"
			>
				<FitHeight className="min-w-0">
					<main>
						<Swap id={stageKey(room)}>
							<StageContent room={room} party={party} me={null} screen />
						</Swap>
					</main>
				</FitHeight>
				<aside className="flex min-h-0 flex-col gap-6">
					{/* Between games the main area already shows everyone; the side is the way in, as large as it can be. */}
					<InviteCard room={room} qr={!playing} big className={cx(!playing && "flex-1")} />
					{playing && <Roster room={room} big className="min-h-0 flex-1" />}
					{room.stage.kind === "game" && (
						<RoundCard game={room.stage.game} round={room.stage.round} rounds={room.stage.rounds} model={room.model} />
					)}
				</aside>
			</div>
		</ScreenContext>
	);
}

/** Where the game stands: its name, the round and one dot per round. Fills the rail beneath the roster. */
function RoundCard({ game, round, rounds, model }: { game: GameId; round: number; rounds: number; model: string }) {
	const t = useT();
	const locale = useLocale();
	return (
		<Card className="flex shrink-0 flex-col items-center p-5 text-center" title="ROUND">
			<div className="flex flex-col items-center gap-3">
				<div className="label">{pick(GAMES[game].name, locale)}</div>
				<div className="display text-balance text-4xl">{t.party.round(round, rounds)}</div>
				<div className="flex gap-2" aria-hidden>
					{Array.from({ length: rounds }, (_, i) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: one dot per round, in order
						<span key={i} className={cx("size-4 rounded-pill", i < round ? "bg-accent" : "bg-raised")} />
					))}
				</div>
				<ModelTag model={model} />
			</div>
		</Card>
	);
}

/** The way into the party: address, code and, between games, a QR code to scan. */
function InviteCard({ room, qr, big = false, className }: { room: RoomView; qr: boolean; big?: boolean; className?: string }) {
	const t = useT();
	return (
		<Card className={cx("text-center", big && qr ? "flex flex-col justify-center p-5" : "p-4", className)} title="LINK">
			<div className="label">{t.party.joinAt}</div>
			<div className={cx("font-mono", big && qr && "text-xl")}>{window.location.host}</div>
			<div className={cx("display tracking-[0.2em]", big && qr ? "my-2 text-6xl" : "my-1 text-4xl")}>{room.code}</div>
			{qr && <QrCode value={joinUrl(room.code)} className={cx("mx-auto", big ? "w-full max-w-72" : "w-36")} />}
		</Card>
	);
}

/** Everyone in the party, best score first. */
function Roster({ room, big = false, className }: { room: RoomView; big?: boolean; className?: string }) {
	const t = useT();
	// Past four players the big screen uses tighter rows without cantons, so the roster keeps a readable size.
	const dense = big && room.players.length > 4;
	const rows = (
		<AnimatePresence>
			{[...room.players]
				.sort((a, b) => b.score - a.score)
				.map((p) => (
					<RosterRow key={p.id} id={p.id} name={p.name} connected={p.connected} canton={p.canton} score={p.score} big={big} dense={dense} />
				))}
		</AnimatePresence>
	);
	return (
		<Card className={cx(big ? "flex flex-col p-5" : "p-4", className)} title="ROSTER">
			<div className="label mb-3">{t.party.players}</div>
			{big ? (
				// Everyone stays on the big screen: a long roster shrinks to fit the card instead of losing its last rows.
				<FitHeight grow={false} className="min-h-0 flex-1">
					<ul className={dense ? "space-y-2" : "space-y-4"}>{rows}</ul>
				</FitHeight>
			) : (
				<ul className="space-y-2">{rows}</ul>
			)}
		</Card>
	);
}

/** One roster line; a room update that leaves this player unchanged does not render it again. */
const RosterRow = memo(function RosterRow({
	id,
	name,
	connected,
	canton,
	score,
	big,
	dense,
}: {
	id: string;
	name: string;
	connected: boolean;
	canton: string | null;
	score: number;
	big: boolean;
	dense: boolean;
}) {
	const spec = useStyle();
	return (
		<motion.li
			layout
			className={cx("flex min-w-0 items-center", dense ? "gap-2" : "gap-3")}
			initial={{ opacity: 0, x: 30 }}
			animate={{ opacity: 1, x: 0 }}
			exit={{ opacity: 0 }}
			transition={spec.motion.enter}
		>
			<Avatar id={id} name={name} size={dense ? 36 : big ? 52 : 32} dim={!connected} />
			<span className={cx("flex-1 truncate font-bold", big && (dense ? "text-xl" : "text-2xl"), !connected && "text-muted")}>{name}</span>
			{canton && !dense && <span className={cx("font-mono text-muted", big ? "text-base" : "text-sm")}>{canton}</span>}
			<span className={cx("display tabular-nums", dense ? "text-2xl" : big ? "text-3xl" : "text-lg")}>
				<CountUp value={score} />
			</span>
		</motion.li>
	);
});

function PlayerGrid({ room, me, party, big = false }: { room: RoomView; me: PlayerView | null; party?: PartyHandle; big?: boolean }) {
	const t = useT();
	const spec = useStyle();
	return (
		<ul className={cx("grid gap-3", big ? "grid-cols-3 tv:grid-cols-4" : "grid-cols-3 sm:grid-cols-4")}>
			<AnimatePresence>
				{room.players.map((p, i) => (
					<motion.li
						key={p.id}
						layout
						className="flex flex-col items-center gap-1 text-center"
						initial={{ scale: 0, rotate: spec.motion.tilt ? -20 : 0 }}
						animate={{ scale: 1, rotate: 0 }}
						exit={{ scale: 0 }}
						transition={{ ...spec.motion.enter, delay: i * 0.03 }}
					>
						<Avatar id={p.id} name={p.name} size={big ? 120 : 60} dim={!p.connected} />
						<span className={cx("max-w-full truncate font-bold", big && "text-3xl", !p.connected && "text-muted")}>{p.name}</span>
						<span className="flex gap-1">
							{p.host && <Chip tone="accent">{t.party.host}</Chip>}
							{p.id === me?.id && <Chip>{t.party.you}</Chip>}
							{!p.connected && <Chip>{t.party.away}</Chip>}
						</span>
						{me?.host && party && p.id !== me.id && (
							<button
								type="button"
								className="min-h-11 px-2 text-muted text-xs underline"
								onClick={() => party.send({ t: "kick", player: p.id })}
							>
								{t.party.kick}
							</button>
						)}
					</motion.li>
				))}
			</AnimatePresence>
		</ul>
	);
}

function Lobby({ room, party, me }: { room: RoomView; party: PartyHandle; me: PlayerView | null }) {
	const t = useT();
	const locale = useLocale();
	const [picked, setChosen] = useState<GameId | null>(null);
	const [level, setLevel] = useState<Level>(room.level);
	const start = parseModel(knownModel(room.model));
	const [version, setVersion] = useState<ModelVersion>(start?.version ?? "v1.5");
	const [size, setSize] = useState<ModelSize>(start?.size ?? "70B");
	const host = room.players.find((p) => p.host);
	const present = room.players.filter((p) => p.connected);
	const online = present.length;
	// Until the host picks, suggest the first game the table can play right now.
	const model = modelOf(version, size);
	const chosen = picked ?? GAME_IDS.find((id) => !startProblem(id, present, model)) ?? GAME_IDS[0];
	const [copied, setCopied] = useState(false);

	return (
		<div className="space-y-6">
			<Card className="p-5 text-center" title="PARTY">
				{/* On a laptop the rail beside the game shows the code, with a QR code. */}
				<div className="label lg:hidden">{t.party.code}</div>
				<div className="display my-1 text-5xl tracking-[0.25em] lg:hidden">{room.code}</div>
				<div className="mt-3 flex flex-wrap justify-center gap-2 lg:mt-0">
					<Button
						variant="plain"
						size="sm"
						onClick={() => {
							void navigator.clipboard?.writeText(joinUrl(room.code));
							setCopied(true);
							setTimeout(() => setCopied(false), 1500);
						}}
					>
						{copied ? t.common.copied : t.common.copy}
					</Button>
					<a
						className="btn btn-plain text-sm"
						href={`/p/${room.code}?screen=1`}
						target="_blank"
						rel="noreferrer"
						title={t.party.screenHelp}
					>
						<Icon name="tv" className="size-4" /> {t.party.screenMode}
					</a>
				</div>
			</Card>

			<section>
				<div className="label mb-3">
					{t.party.players}
					{DOT}
					{online}
				</div>
				<PlayerGrid room={room} me={me} party={party} />
			</section>

			{me?.host && online === 1 && !sessionStorage.getItem(`created:${room.code}`) && (
				<Card className="space-y-1 p-4" role="status">
					<p className="font-bold text-lg">{t.party.lonely}</p>
					<p className="text-muted">{t.party.lonelyHelp}</p>
				</Card>
			)}

			{me?.host ? (
				<section className="space-y-3">
					<p className="text-muted">{t.party.youAreHost}</p>
					<div className="grid gap-2">
						{GAME_IDS.map((id) => {
							const problem = startProblem(id, present, model);
							const enough = problem === null;
							return (
								<button
									key={id}
									type="button"
									aria-pressed={chosen === id}
									onClick={() => {
										sound.play("tap");
										setChosen(id);
									}}
									className={cx("card flex items-center gap-3 p-3 text-left", chosen === id && "ring-4 ring-accent")}
								>
									<span
										className={cx("w-20 shrink-0 overflow-hidden rounded-control transition sm:w-36", !enough && "opacity-40 grayscale")}
									>
										<GameArt game={id} bleed className="w-full" />
									</span>
									<span className="flex-1">
										<span className="block font-bold text-lg">{pick(GAMES[id].name, locale)}</span>
										<span className="block text-muted text-sm">
											{problem === null
												? pick(GAMES[id].tagline, locale)
												: problem === "needs-canton"
													? t.party.needCanton
													: problem === "needs-logprobs"
														? t.party.needLogprobs
														: problem === "too-many-players"
															? t.party.maxPlayers(GAMES[id].maxPlayers ?? 0)
															: t.party.needPlayers(GAMES[id].minPlayers)}
										</span>
									</span>
									<span className="label">{t.party.minutes(GAMES[id].minutes)}</span>
								</button>
							);
						})}
					</div>
					<div>
						<Label className="mb-2">{t.party.level}</Label>
						<Segmented
							label={t.party.level}
							value={level}
							onChange={setLevel}
							options={LEVELS.map((value) => ({ value, label: t.party.levels[value] }))}
						/>
						<p className="mt-2 text-muted text-sm">{t.party.levelHelp[level]}</p>
					</div>
					<div>
						<Label className="mb-2">{t.party.model}</Label>
						<div className="flex flex-wrap gap-x-4 gap-y-2">
							<Segmented
								label={t.party.modelVersion}
								value={version}
								onChange={setVersion}
								options={MODEL_VERSIONS.map((value) => ({ value, label: value }))}
							/>
							<Segmented
								label={t.party.modelSize}
								value={size}
								onChange={setSize}
								options={MODEL_SIZES.map((value) => ({ value, label: value }))}
							/>
						</div>
						<p className="mt-2 text-muted text-sm">{t.party.modelHelp}</p>
					</div>
					<ExampleRound key={chosen} game={chosen} />
					<Button
						size="xl"
						className="sticky bottom-3 w-full backdrop-blur-md"
						cue="phase"
						disabled={startProblem(chosen, present, model) !== null}
						onClick={() => party.send({ t: "start", game: chosen, level, model })}
					>
						{t.party.start} {pick(GAMES[chosen].name, locale)}
					</Button>
				</section>
			) : (
				<Card className="p-5 text-center">
					<Art scene="waiting" className="mx-auto mb-3 w-full max-w-sm" />
					<p className="text-lg">{host ? t.party.hostPicks(host.name) : t.party.waiting}</p>
				</Card>
			)}
		</div>
	);
}

function ScreenLobby({ room }: { room: RoomView }) {
	const t = useT();
	return (
		<div className="space-y-10">
			<div>
				<h1 className="flex items-center gap-[0.25em] text-7xl tv:text-9xl">
					<ApertusMark className="h-[0.75em] shrink-0" />
					{t.app.name}
				</h1>
				<p className="mt-4 max-w-3xl text-2xl">
					{t.app.headline} {t.app.lede}
				</p>
			</div>
			{room.players.length === 0 ? (
				<div className="flex items-center gap-8">
					<Art scene="waiting" className="w-96 shrink-0" />
					<p className="display animate-float text-4xl text-muted">{t.party.waiting}</p>
				</div>
			) : (
				<PlayerGrid room={room} me={null} big />
			)}
		</div>
	);
}
