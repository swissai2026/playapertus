import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { motion } from "motion/react";
import { lazy, Suspense, useEffect, useState } from "react";
import { GAME_IDS, GAMES, type GameId } from "../../shared/games";
import { pick } from "../../shared/locale";
import { isRoomCode, ROOM_ALPHABET, ROOM_CODE_LENGTH } from "../../shared/protocol";
import { Art, GameArt } from "../art/scenes";
import { useLocale, useT } from "../i18n";
import { api } from "../lib/api";
import { ensureSession } from "../lib/identity";
import { dailyQuery, roundsQuery } from "../lib/queries";
import { getSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Button, Card, Chip, cx, Spinner } from "../ui/core";
import { CountUp, Sheet } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { ProfileSheet } from "../ui/ProfileSheet";
import { Shell } from "../ui/Shell";

/** The rules of a game, loaded on the first preview so the home page stays light. */
const HowToPlay = lazy(() => import("../games/HowTo").then((m) => ({ default: m.HowToPlay })));

/**
 * Warms the party screen while the visitor reads: its code once the page is idle, and at once on hover,
 * focus or touch of a button that leads there. The guest session its socket needs is started too.
 */
function usePartyIntent() {
	const router = useRouter();
	useEffect(() => {
		const id = window.setTimeout(() => {
			void router.preloadRoute({ to: "/p/$code", params: { code: "AAAA" } });
			void ensureSession().catch(() => {});
		}, 1200);
		return () => window.clearTimeout(id);
	}, [router]);
	const preload = () => void router.preloadRoute({ to: "/p/$code", params: { code: "AAAA" } });
	return { onPointerEnter: preload, onFocus: preload, onTouchStart: preload };
}

export function HomePage() {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const navigate = useNavigate();
	const [code, setCode] = useState("");
	const [creating, setCreating] = useState(false);
	const [pending, setPending] = useState<string | null>(null);
	const [short, setShort] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);
	const [preview, setPreview] = useState<GameId | null>(null);
	const live = useQuery(roundsQuery);
	const daily = useQuery(dailyQuery);
	const intent = usePartyIntent();

	const go = (room: string) => {
		if (!getSettings().onboarded) {
			setPending(room);
			return;
		}
		sound.play("whoosh");
		void navigate({ to: "/p/$code", params: { code: room } });
	};

	/** Starts a party; with a game, the lobby opens with that game already picked. */
	const create = async (game?: GameId) => {
		setCreating(true);
		setProblem(null);
		try {
			const { code: room } = await api.createParty();
			sessionStorage.setItem(`created:${room}`, "1");
			if (game) sessionStorage.setItem(`game:${room}`, game);
			setPreview(null);
			go(room);
		} catch {
			setProblem(t.home.createFailed);
		} finally {
			setCreating(false);
		}
	};

	const clean = (value: string) =>
		value
			.toUpperCase()
			.split("")
			.filter((ch) => ROOM_ALPHABET.includes(ch))
			.join("")
			.slice(0, ROOM_CODE_LENGTH);

	return (
		<Shell>
			<section
				className={cx(
					"grid gap-x-8 gap-y-6 pt-4 lg:grid-cols-[1.2fr_1fr] lg:grid-rows-[auto_1fr]",
					spec.shell === "grid" && "lg:grid-cols-[2fr_1fr]",
				)}
			>
				<div className="lg:col-start-1 lg:row-start-1">
					<motion.h1
						className={cx("text-4xl sm:text-6xl", spec.shell === "grid" && "font-black")}
						initial={{ opacity: 0, y: spec.motion.distance }}
						animate={{ opacity: 1, y: 0 }}
						transition={spec.motion.enter}
					>
						{t.app.headline}
					</motion.h1>
					<p className="mt-4 max-w-xl text-lg sm:text-xl">
						{t.app.lede}{" "}
						<Link to="/about" className="whitespace-nowrap text-muted underline underline-offset-4 hover:text-accent-ink">
							{t.legal.about} →
						</Link>
					</p>
					{live.data && live.data.rounds > 0 && (
						<Link to="/findings" className="chip mt-4 hover:bg-ink hover:text-bg">
							<span className="relative flex size-2.5">
								<span className="absolute inline-flex size-full animate-ping rounded-full bg-good opacity-75" />
								<span className="relative inline-flex size-2.5 rounded-full bg-good" />
							</span>
							<CountUp value={live.data.rounds} /> {t.home.live}
						</Link>
					)}
				</div>

				<Card tiltKey="join" className="space-y-4 self-start p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center" title="START">
					<Button size="xl" className="w-full" onClick={() => create()} disabled={creating} cue="submit" {...intent}>
						{creating ? (
							<>
								<Spinner />
								<span className="sr-only">{t.common.loading}</span>
							</>
						) : (
							t.home.create
						)}
					</Button>
					{problem && (
						<p role="alert" className="font-semibold text-bad">
							{problem}
						</p>
					)}
					<div className="flex items-center gap-3 text-muted">
						<hr className="rule flex-1" />
						<span className="label">{t.home.or}</span>
						<hr className="rule flex-1" />
					</div>
					<form
						className="flex gap-2"
						onSubmit={(e) => {
							e.preventDefault();
							if (isRoomCode(code)) go(code);
							else setShort(true);
						}}
					>
						<input
							aria-label={t.party.code}
							className="field min-w-0 flex-1 text-center font-mono text-2xl uppercase tracking-[0.4em] sm:text-3xl"
							placeholder={t.home.codePlaceholder}
							value={code}
							inputMode="text"
							autoCapitalize="characters"
							autoComplete="off"
							onFocus={intent.onFocus}
							onChange={(e) => {
								setShort(false);
								setCode(clean(e.target.value));
								sound.play("type");
							}}
						/>
						<Button type="submit" variant="pop" size="lg" {...intent}>
							{t.home.join}
						</Button>
					</form>
					<p className={cx("text-sm", short ? "font-semibold text-bad" : "text-muted")} role={short ? "alert" : undefined}>
						{short ? t.home.codeShort : t.home.codeHelp}
					</p>
				</Card>
				<Art scene="home" className="w-full max-w-xl lg:col-start-1 lg:row-start-2" />
			</section>

			{daily.data && (
				<Card tiltKey="daily" className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3 p-5" title="DAILY">
					<div className="min-w-0 flex-1 basis-56">
						<h2 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-2xl">
							{t.daily.title}
							{daily.data.streak > 0 && (
								<Chip tone="accent" className="text-base">
									<Icon name="fire" className="size-4" /> {t.daily.streak(daily.data.streak)}
								</Chip>
							)}
						</h2>
						<p className="mt-1 text-muted">{daily.data.result ? t.daily.homeDone : t.daily.homeHelp}</p>
					</div>
					<Link to="/daily" className={cx("btn", daily.data.result ? "btn-plain" : "btn-pop", "text-lg max-sm:w-full")}>
						{daily.data.result ? t.daily.homeDoneCta : t.daily.homeCta} →
					</Link>
				</Card>
			)}

			<section className="mt-14">
				<h2 className="mb-4 text-3xl">{t.home.games}</h2>
				{/* One column on phones; on tablets the first game spans both columns; on desktop two wide cards over three. */}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
					{GAME_IDS.map((id, i) => (
						<Card
							key={id}
							tiltKey={id}
							delay={0.05 * i}
							className={cx("overflow-hidden", i === 0 ? "sm:col-span-2 lg:col-span-3" : i === 1 ? "lg:col-span-3" : "lg:col-span-2")}
							whileHover={{ y: -4 }}
						>
							<button
								type="button"
								className={cx("flex size-full cursor-pointer flex-col text-left", i === 0 && "sm:max-lg:flex-row")}
								onClick={() => {
									sound.play("tap");
									setPreview(id);
								}}
								{...intent}
							>
								<GameArt game={id} bleed className={cx("w-full", i === 0 && "sm:max-lg:w-1/2")} />
								<span className={cx("flex flex-1 flex-col p-5", i === 0 && "sm:max-lg:justify-center")}>
									<span className="display text-balance text-xl">{pick(GAMES[id].name, locale)}</span>
									<span className="mt-1 text-muted text-sm">{pick(GAMES[id].tagline, locale)}</span>
									<span className="label mt-auto flex items-center gap-2 pt-3">
										{t.home.players(GAMES[id].minPlayers, GAMES[id].maxPlayers)}
										<span aria-hidden>·</span>
										{t.party.minutes(GAMES[id].minutes)}
									</span>
								</span>
							</button>
						</Card>
					))}
				</div>
			</section>

			<section className="mt-14 grid gap-6 lg:grid-cols-2">
				<Card tiltKey="mission" className="p-6" title="WHY">
					<p className="text-lg leading-relaxed">{t.home.mission}</p>
					<Link to="/findings" className="btn btn-plain mt-5">
						{t.home.findingsTeaser} →
					</Link>
				</Card>
				<Card tiltKey="how" className="p-6" title="HOW">
					<h2 className="mb-3 text-2xl">{t.home.howTitle}</h2>
					<ol className="space-y-3">
						{t.home.how.map((step, i) => (
							<li key={step} className="flex gap-3">
								<span className="display grid size-8 shrink-0 place-items-center rounded-pill bg-accent text-on-accent">{i + 1}</span>
								<span className="pt-1">{step}</span>
							</li>
						))}
					</ol>
				</Card>
			</section>

			<Sheet open={preview !== null} onClose={() => setPreview(null)} title={preview ? pick(GAMES[preview].name, locale) : undefined}>
				{preview && (
					<div className="space-y-5">
						<Suspense
							fallback={
								<div className="grid place-items-center py-20 text-accent-ink">
									<Spinner />
								</div>
							}
						>
							<HowToPlay game={preview} />
						</Suspense>
						<Button size="xl" className="sticky bottom-0 w-full" onClick={() => create(preview)} disabled={creating} cue="submit">
							{creating ? <Spinner /> : t.home.startWith(pick(GAMES[preview].name, locale))}
						</Button>
						{problem && (
							<p role="alert" className="font-semibold text-bad">
								{problem}
							</p>
						)}
					</div>
				)}
			</Sheet>

			<ProfileSheet
				open={pending !== null}
				code={pending ?? undefined}
				onClose={() => {
					const room = pending;
					setPending(null);
					if (room && getSettings().onboarded) go(room);
				}}
			/>
		</Shell>
	);
}
