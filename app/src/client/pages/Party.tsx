import { getRouteApi, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { memo, useEffect, useRef, useState } from "react";
import { GAME_IDS, GAMES, type GameId } from "../../shared/games";
import { LEVELS, type Level } from "../../shared/levels";
import { pick } from "../../shared/locale";
import { knownModel, MODEL_SIZES, MODEL_VERSIONS, type ModelSize, type ModelVersion, modelOf, parseModel } from "../../shared/models";
import type { PlayerView, RoomView } from "../../shared/protocol";
import { isRoomCode, startProblem } from "../../shared/protocol";
import { encodeResult } from "../../shared/result";
import { Art, GameArt } from "../art/scenes";
import { GAME_VIEWS } from "../games";
import { ExampleRound } from "../games/ExampleRound";
import { Intro } from "../games/Intro";
import { DOCK_CLEARANCE, ModelTag, PhaseHint, ReactionDock, ReactionLayer, ScreenContext } from "../games/kit";
import { LocaleScope, useLocale, useT } from "../i18n";
import { useMedia } from "../lib/media";
import { type PartyHandle, useParty } from "../lib/party";
import { getSettings, setAutoMusic, updateSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { type Moment, moodFor, nextMoodChange, tensionWindow, timeLeft } from "../sound/schedule";
import { useBorrowedLook, useStyle } from "../styles/StyleProvider";
import { Avatar, AvatarHues } from "../ui/Avatar";
import { GROUND } from "../ui/Backdrop";
import { Button, Card, Chip, cx, DOT, FitHeight, Label, Segmented, Spinner, Swap } from "../ui/core";
import { CountUp, celebrate, QrCode, Toast, useFlash } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { ProfileSheet } from "../ui/ProfileSheet";
import { SettingsSheet, Shell } from "../ui/Shell";

const route = getRouteApi("/p/$code");

export default function PartyPage() {
	const code = route.useParams({ select: (p) => p.code.toUpperCase() });
	const screen = route.useSearch({ select: (s) => s.screen === true });
	const [onboarded, setOnboarded] = useState(() => screen || getSettings().onboarded);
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

	useEffect(() => {
		if (phase && phase !== "reveal") sound.play("phase");
	}, [key]);

	const entered = useRef({ key, at: Date.now() });
	const kind = stage.kind;
	// biome-ignore lint/correctness/useExhaustiveDependencies: `key` marks the moment the phase begins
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
		const left = timeLeft(phase && phase !== "reveal" ? deadline : null, Date.now(), skew);
		if (left === null || left <= 0) return;
		const timer = window.setTimeout(() => sound.play("timeup"), left);
		return () => window.clearTimeout(timer);
	}, [phase, deadline, skew]);
}

function StageContent({ room, party, me, screen }: { room: RoomView; party: PartyHandle; me: PlayerView | null; screen: boolean }) {
	const stage = room.stage;
	usePhaseSound(room, party.skew, screen || me?.host === true);
	if (stage.kind === "lobby") return screen ? <ScreenLobby room={room} /> : <Lobby room={room} party={party} me={me} />;
	if (stage.kind === "podium") return <Podium room={room} party={party} me={me} screen={screen} />;
	if (stage.kind === "intro") return <Intro room={room} stage={stage} party={party} me={me} screen={screen} />;
	const View = GAME_VIEWS[stage.game];
	if (!stage.view) return <Spinner />;
	return (
		<>
			{stage.round === 1 && <PhaseHint game={stage.game} phase={stage.phase} screen={screen} />}
			<View view={stage.view} room={room} stage={stage} party={party} screen={screen} me={me} />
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
		<Card className={cx("text-center", big ? "flex flex-col justify-center p-5" : "p-4", className)} title="LINK">
			<div className="label">{t.party.joinAt}</div>
			<div className={cx("font-mono", big && "text-xl")}>{window.location.host}</div>
			<div className={cx("display my-2 tracking-[0.2em]", big ? "text-6xl" : "text-4xl")}>{room.code}</div>
			{qr && <QrCode value={joinUrl(room.code)} className={cx("mx-auto", big ? "w-full max-w-72" : "w-36")} />}
		</Card>
	);
}

/** Everyone in the party, best score first. */
function Roster({ room, big = false, className }: { room: RoomView; big?: boolean; className?: string }) {
	const t = useT();
	return (
		<Card className={cx(big ? "flex flex-col p-5" : "p-4", className)} title="ROSTER">
			<div className="label mb-3">{t.party.players}</div>
			<ul className={big ? "min-h-0 space-y-4 overflow-hidden" : "space-y-2"}>
				<AnimatePresence>
					{[...room.players]
						.sort((a, b) => b.score - a.score)
						.map((p) => (
							<RosterRow key={p.id} id={p.id} name={p.name} connected={p.connected} canton={p.canton} score={p.score} big={big} />
						))}
				</AnimatePresence>
			</ul>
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
}: {
	id: string;
	name: string;
	connected: boolean;
	canton: string | null;
	score: number;
	big: boolean;
}) {
	const spec = useStyle();
	return (
		<motion.li
			layout
			className="flex items-center gap-3"
			initial={{ opacity: 0, x: 30 }}
			animate={{ opacity: 1, x: 0 }}
			exit={{ opacity: 0 }}
			transition={spec.motion.enter}
		>
			<Avatar id={id} name={name} size={big ? 52 : 32} dim={!connected} />
			<span className={cx("flex-1 truncate font-bold", big && "text-2xl", !connected && "text-muted")}>{name}</span>
			{canton && <span className={cx("font-mono text-muted", big ? "text-base" : "text-sm")}>{canton}</span>}
			<span className={cx("display tabular-nums", big ? "text-3xl" : "text-lg")}>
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
				<h1 className="text-7xl tv:text-9xl">{t.app.name}</h1>
				<p className="mt-4 max-w-3xl text-2xl">{t.app.tagline}</p>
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

/** One line to send to friends: the game, your place and whether you beat Apertus, with the way to play. */
function ShareResult({
	game,
	rows,
	me,
}: {
	game: GameId;
	rows: { id: string; score: number; bot: boolean; place: number }[];
	me: PlayerView;
}) {
	const t = useT();
	const locale = useLocale();
	const [toast, setToast] = useFlash();
	const place = rows.find((r) => r.id === me.id)?.place ?? rows.length;
	const apertus = rows.find((r) => r.bot)?.score ?? 0;
	const mine = rows.find((r) => r.id === me.id)?.score ?? 0;
	const share = async () => {
		const text = t.party.shareText(pick(GAMES[game].name, locale), place, rows.length, mine > apertus);
		const url = `${window.location.origin}/r/${encodeResult({ game, place, of: rows.length, beat: mine > apertus, locale, name: me.name })}`;
		if (navigator.share) {
			await navigator.share({ text, url }).catch(() => {});
			return;
		}
		await navigator.clipboard?.writeText(`${text} ${url}`);
		setToast(t.party.copied);
	};
	return (
		<>
			<Button variant="ghost" className="w-full" onClick={share}>
				<Icon name="share" /> {t.party.share}
			</Button>
			<Toast message={toast} />
		</>
	);
}

function Podium({ room, party, me, screen }: { room: RoomView; party: PartyHandle; me: PlayerView | null; screen: boolean }) {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const stage = room.stage;
	const standings = stage.kind === "podium" ? stage.standings : [];
	const apertus = stage.kind === "podium" ? stage.apertusScore : 0;
	const best = standings[0]?.score;
	const winners = standings.filter((s) => s.score === best);
	const apertusWins = best === undefined || apertus > best;
	const max = Math.max(apertus, ...standings.map((s) => s.score), 1);
	const sorted = [
		...standings.map((s) => ({ ...s, bot: false })),
		{ id: "apertus", name: t.party.apertus, score: apertus, bot: true },
	].sort((a, b) => b.score - a.score);
	// Equal scores share a place: 1, 2, 2, 4.
	const rows = sorted.map((r) => ({ ...r, place: 1 + sorted.filter((o) => o.score > r.score).length }));

	const game = stage.kind === "podium" ? stage.game : null;
	useEffect(() => {
		const known = getSettings().known;
		if (game && !known.includes(game)) updateSettings({ known: [...known, game] });
	}, [game]);

	useEffect(() => {
		const timer = window.setTimeout(() => {
			sound.play(apertusWins ? "lose" : "win");
			if (!apertusWins) celebrate("big");
		}, 600);
		return () => window.clearTimeout(timer);
	}, [apertusWins]);

	return (
		<div className="space-y-6">
			<div className="text-center">
				<div className="label">{stage.kind === "podium" && pick(GAMES[stage.game].name, locale)}</div>
				<ModelTag model={room.model} className="mt-2" />
				{screen && (
					<div className="my-6 flex justify-center gap-8">
						{(apertusWins ? [{ id: "apertus", name: t.party.apertus, bot: true }] : winners.map((w) => ({ ...w, bot: false }))).map(
							(w, i) => (
								<motion.div
									key={w.id}
									className="relative"
									initial={{ scale: 0, rotate: -25, y: 60 }}
									animate={{ scale: 1, rotate: 0, y: 0 }}
									transition={{ ...spec.motion.snap, delay: 0.5 + i * 0.2 }}
								>
									<Avatar id={w.id} name={w.name} size={176} bot={w.bot} />
									{!w.bot && (
										<span className="absolute -top-3 -right-3 grid size-16 place-items-center rounded-pill bg-sun text-on-sun shadow-glow">
											<Icon name="medal" className="size-9" />
										</span>
									)}
								</motion.div>
							),
						)}
					</div>
				)}
				<h2 className={cx("text-5xl", screen && "text-balance text-8xl")}>
					{apertusWins ? t.party.apertusWins : t.party.winner(winners.map((w) => w.name))}
				</h2>
			</div>
			<ul className={cx("space-y-3", screen && "space-y-5")}>
				{rows.map((r, i) => (
					<motion.li
						key={r.id}
						className="flex items-center gap-3"
						initial={{ opacity: 0, x: -40 }}
						animate={{ opacity: 1, x: 0 }}
						transition={{ ...spec.motion.enter, delay: 0.15 * (rows.length - i) }}
					>
						<span className={cx("display w-8 text-right text-2xl", screen && "w-12 text-4xl")}>{r.place}</span>
						<Avatar id={r.id} name={r.name} size={screen ? 72 : 44} bot={r.bot} />
						<div className="flex-1">
							<div className={cx("font-bold", screen && "text-3xl", r.id === me?.id && "text-accent-ink")}>{r.name}</div>
							<motion.div
								className={cx("mt-1 h-3 rounded-pill", screen && "h-5", r.bot ? "bg-bot" : r.place === 1 ? "bg-accent" : "bg-pop")}
								initial={{ width: 0 }}
								animate={{ width: `${Math.max(4, (r.score / max) * 100)}%` }}
								transition={{ duration: 1, delay: 0.2 + 0.15 * (rows.length - i), ease: [0.2, 0.8, 0.2, 1] }}
							/>
						</div>
						<span className={cx("display text-2xl tabular-nums", screen && "text-5xl")}>
							<CountUp value={r.score} />
						</span>
					</motion.li>
				))}
			</ul>
			{me && !screen && stage.kind === "podium" && <ShareResult game={stage.game} rows={rows} me={me} />}
			{me?.host && stage.kind === "podium" && (
				<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
					<Button
						size="lg"
						cue="phase"
						onClick={() => party.send({ t: "start", game: stage.game, level: room.level, model: knownModel(room.model) })}
					>
						{t.party.playAgain}
					</Button>
					<Button size="lg" variant="plain" onClick={() => party.send({ t: "lobby" })}>
						{t.party.otherGame}
					</Button>
				</div>
			)}
		</div>
	);
}
