import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { motion } from "motion/react";
import { useState } from "react";
import { GAME_IDS, GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { isRoomCode, ROOM_ALPHABET, ROOM_CODE_LENGTH } from "../../shared/protocol";
import { Art, GameArt } from "../art/scenes";
import { useLocale, useT } from "../i18n";
import { api } from "../lib/api";
import { getSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { Button, Card, Chip, cx } from "../ui/core";
import { CountUp } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { ProfileSheet } from "../ui/ProfileSheet";
import { Shell } from "../ui/Shell";

export function HomePage() {
	const t = useT();
	const locale = useLocale();
	const spec = useStyle();
	const navigate = useNavigate();
	const [code, setCode] = useState("");
	const [creating, setCreating] = useState(false);
	const [pending, setPending] = useState<string | null>(null);
	const live = useQuery({ queryKey: ["rounds"], queryFn: api.rounds });
	const daily = useQuery({ queryKey: ["daily"], queryFn: api.daily, retry: false });

	const go = (room: string) => {
		if (!getSettings().onboarded) {
			setPending(room);
			return;
		}
		sound.play("whoosh");
		void navigate({ to: "/p/$code", params: { code: room } });
	};

	const create = async () => {
		setCreating(true);
		try {
			const { code: room } = await api.createParty();
			go(room);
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
			<section className={cx("grid items-center gap-8 pt-4 lg:grid-cols-[1.2fr_1fr]", spec.shell === "grid" && "lg:grid-cols-[2fr_1fr]")}>
				<div>
					<motion.h1
						className={cx("text-5xl sm:text-7xl", spec.shell === "grid" && "font-black sm:text-8xl")}
						initial={{ opacity: 0, y: spec.motion.distance }}
						animate={{ opacity: 1, y: 0 }}
						transition={spec.motion.enter}
					>
						{t.app.name}
					</motion.h1>
					<p className="mt-4 max-w-xl text-lg sm:text-xl">{t.app.tagline}</p>
					{live.data && live.data.rounds > 0 && (
						<Link to="/atlas" className="chip mt-4 hover:bg-ink hover:text-bg">
							<span className="relative flex size-2.5">
								<span className="absolute inline-flex size-full animate-ping rounded-full bg-good opacity-75" />
								<span className="relative inline-flex size-2.5 rounded-full bg-good" />
							</span>
							<CountUp value={live.data.rounds} /> {t.home.live}
						</Link>
					)}
					<Art scene="home" className="mt-6 hidden w-full max-w-xl sm:block" />
				</div>

				<Card tiltKey="join" className="space-y-4 p-6" title="START">
					<Button size="xl" className="w-full" onClick={create} disabled={creating} cue="submit">
						{t.home.create}
					</Button>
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
							onChange={(e) => {
								setCode(clean(e.target.value));
								sound.play("type");
							}}
						/>
						<Button type="submit" variant="pop" size="lg" disabled={!isRoomCode(code)}>
							{t.home.join}
						</Button>
					</form>
					<p className="text-muted text-sm">{t.home.codeHelp}</p>
				</Card>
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
							className={cx(
								"flex flex-col overflow-hidden",
								i === 0 ? "sm:col-span-2 sm:max-lg:flex-row lg:col-span-3" : i === 1 ? "lg:col-span-3" : "lg:col-span-2",
							)}
							whileHover={{ y: -4 }}
						>
							<GameArt game={id} bleed className={cx("w-full", i === 0 && "sm:max-lg:w-1/2")} />
							<div className={cx("p-5", i === 0 && "sm:max-lg:flex-1 sm:max-lg:self-center")}>
								<h3 className="text-xl">{pick(GAMES[id].name, locale)}</h3>
								<p className="mt-1 text-muted text-sm">{pick(GAMES[id].tagline, locale)}</p>
							</div>
						</Card>
					))}
				</div>
			</section>

			<section className="mt-14 grid gap-6 lg:grid-cols-2">
				<Card tiltKey="mission" className="p-6" title="WHY">
					<p className="text-lg leading-relaxed">{t.home.mission}</p>
					<Link to="/atlas" className="btn btn-plain mt-5">
						{t.home.atlasTeaser} →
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

			<ProfileSheet
				open={pending !== null}
				onClose={() => {
					const room = pending;
					setPending(null);
					if (room && getSettings().onboarded) go(room);
				}}
			/>
		</Shell>
	);
}
