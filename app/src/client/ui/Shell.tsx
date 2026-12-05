import { Link, useRouterState } from "@tanstack/react-router";
import { motion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { LOCALES } from "../../shared/locale";
import { LOCALE_NAMES, useT } from "../i18n";
import { SCHEMES, setMusic, updateSettings, useMusicOn, useSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { loadAllStyles } from "../styles/load";
import { useStyle } from "../styles/StyleProvider";
import { STYLE_IDS, type StyleId } from "../styles/styles";
import { Backdrop } from "./Backdrop";
import { Button, cx, DOT, Segmented, Toggle as Switch } from "./core";
import { Sheet } from "./feedback";
import { ApertusMark, Icon, type IconName, SwissFlag } from "./icons";

const NAV = [
	{ to: "/", key: "play" },
	{ to: "/daily", key: "daily" },
	{ to: "/atlas", key: "atlas" },
	{ to: "/me", key: "me" },
] as const;

/** Page frame. Each style arranges header, navigation, content and footer its own way. */
export function Shell({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
	const spec = useStyle();
	if (bare) {
		return (
			<>
				<Backdrop quiet />
				{children}
			</>
		);
	}
	return (
		<div className={cx("shell flex min-h-dvh flex-col", spec.nav === "rail" && "lg:flex-row", spec.shell === "terminal" && "p-2 sm:p-4")}>
			<Backdrop />
			{spec.nav === "rail" && <Rail />}
			<div className={cx("flex min-w-0 flex-1 flex-col", spec.shell === "terminal" && "border-2 border-double border-ink")}>
				<Topline />
				<Header />
				<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16">{children}</main>
				{spec.nav === "dock" && (
					<nav className="site-dock sticky bottom-3 z-40 mx-auto mb-3 flex">
						<NavLinks />
					</nav>
				)}
				<Footer />
			</div>
		</div>
	);
}

function Wordmark() {
	const spec = useStyle();
	const t = useT();
	if (spec.shell === "terminal") return <span className="display text-2xl">&gt; PLAY_APERTUS</span>;
	const mark = <ApertusMark className="h-[0.8em] shrink-0" />;
	if (spec.shell === "grid")
		return (
			<span className="display flex items-center gap-2 font-black text-2xl">
				<ApertusMark className="h-[0.8em] shrink-0 text-accent" />
				{t.app.name}
			</span>
		);
	if (spec.shell === "cabinet")
		return (
			<span className="display flex items-center gap-2 text-2xl text-accent-ink">
				{mark}
				PLAY★APERTUS
			</span>
		);
	if (spec.shell === "scatter" || spec.shell === "float")
		return (
			<motion.span className="display flex items-center gap-2 text-2xl" whileHover={{ rotate: spec.motion.tilt ? -3 : 0 }}>
				{mark}
				{t.app.name}
			</motion.span>
		);
	return (
		<span className="wordmark display flex items-center gap-2 text-2xl">
			{mark}
			<span>{t.app.name}</span>
		</span>
	);
}

/** The line above the header: the edition line of a newspaper, or a banner that scrolls past. */
function Topline() {
	const spec = useStyle();
	const t = useT();
	const locale = useSettings((s) => s.locale);
	if (spec.topline === "none") return null;
	if (spec.topline === "dateline") {
		const now = new Date();
		const day = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86400000);
		return (
			<div className="topline" aria-hidden>
				<span>No. {day}</span>
				<span>{now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
				<span>CHF 2.50</span>
			</div>
		);
	}
	const banner = Array.from({ length: 8 }, () => `${t.app.name.toUpperCase()} ★`).join(" ");
	return (
		<div className="topline" aria-hidden>
			<div className="topline-track">
				<span>{banner}</span>
				<span>{banner}</span>
			</div>
		</div>
	);
}

const NAV_ICONS: Record<(typeof NAV)[number]["key"], IconName> = { play: "star", daily: "fire", atlas: "map", me: "bot" };

/** The page links, in whatever container the style puts them. */
function NavLinks() {
	const t = useT();
	const spec = useStyle();
	const path = useRouterState({ select: (s) => s.location.pathname });
	return NAV.map((n, i) => {
		const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
		return (
			<Link
				key={n.to}
				to={n.to}
				onClick={() => sound.play("tap")}
				data-active={active || undefined}
				className={cx(
					"nav-link relative flex items-center transition-colors",
					spec.nav === "inline" && "min-h-11 px-3 font-bold",
					spec.nav === "inline" && (active ? "text-accent-ink" : "text-ink hover:text-accent-ink"),
					spec.shell === "grid" && "px-0 font-display text-lg",
					spec.shell === "terminal" && "uppercase",
				)}
			>
				{spec.shell === "grid" && <span className="mr-1 font-mono text-muted text-xs">0{i + 1}</span>}
				{spec.shell === "terminal" && (active ? "▸ " : "  ")}
				{spec.nav !== "inline" && (
					<span className="nav-mark" aria-hidden>
						<span className="nav-num">{i + 1}</span>
						<Icon name={NAV_ICONS[n.key]} className="nav-icon size-5" />
					</span>
				)}
				<span className="nav-label">{t.nav[n.key]}</span>
				{spec.nav === "inline" && active && spec.shell !== "terminal" && spec.shell !== "grid" && (
					<motion.span
						layoutId="nav-underline"
						className="absolute inset-x-2 -bottom-0.5 h-1 rounded-pill bg-accent"
						transition={spec.motion.snap}
					/>
				)}
			</Link>
		);
	});
}

/** A column down the left edge on wide screens. */
function Rail() {
	return (
		<nav className="site-rail sticky top-0 hidden h-dvh shrink-0 lg:flex">
			<NavLinks />
		</nav>
	);
}

function Header() {
	const t = useT();
	const spec = useStyle();
	const [settingsOpen, setSettingsOpen] = useState(false);

	return (
		<header
			className={cx(
				"site-header sticky top-0 z-40 mb-6",
				spec.shell === "float" && "px-3 pt-3",
				spec.shell === "scatter" && "px-3 pt-3",
				spec.shell === "grid" && "border-ink border-b-2 bg-bg",
				spec.shell === "terminal" && "border-ink border-b-2 bg-bg",
				spec.shell === "cabinet" && "border-line border-b bg-bg/70 backdrop-blur",
			)}
		>
			<div
				className={cx(
					"site-bar mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-4 py-2",
					(spec.shell === "float" || spec.shell === "scatter") && "card px-4",
					spec.shell === "grid" && "py-4",
				)}
			>
				<Link to="/" className="site-brand mr-auto">
					<Wordmark />
				</Link>
				{spec.nav === "inline" && (
					<nav className={cx("site-nav hidden items-center sm:flex", spec.shell === "grid" ? "gap-6" : "gap-1")}>
						<NavLinks />
					</nav>
				)}
				<button
					type="button"
					aria-label={t.nav.settings}
					onClick={() => setSettingsOpen(true)}
					onPointerEnter={loadAllStyles}
					onFocus={loadAllStyles}
					onTouchStart={loadAllStyles}
					className="btn btn-plain site-settings ml-2 px-3 py-2 text-sm"
				>
					<SettingsIcon />
				</button>
				{spec.nav === "inline" && (
					<nav className="site-nav flex basis-full justify-center gap-1 sm:hidden">
						<NavLinks />
					</nav>
				)}
			</div>
			{spec.nav === "strip" && (
				<nav className="site-strip mx-auto grid max-w-6xl grid-cols-4">
					<NavLinks />
				</nav>
			)}
			{spec.nav === "rail" && (
				<nav className="site-nav mx-auto flex max-w-6xl justify-center gap-1 px-4 pb-2 lg:hidden">
					<NavLinks />
				</nav>
			)}
			<SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
		</header>
	);
}

function SettingsIcon() {
	return (
		<svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
			<path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
			<circle cx="16" cy="7" r="2.5" />
			<circle cx="10" cy="17" r="2.5" />
		</svg>
	);
}

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
	const t = useT();
	const settings = useSettings();
	const musicOn = useMusicOn();
	return (
		<Sheet open={open} onClose={onClose} title={t.nav.settings}>
			<div className="space-y-6">
				<h2 className="text-3xl">{t.nav.settings}</h2>
				<section>
					<div className="label mb-3">{t.nav.style}</div>
					<StylePicker value={settings.style} onChange={(style) => updateSettings({ style })} />
				</section>
				<section>
					<div className="label mb-3">{t.nav.scheme}</div>
					<Segmented
						label={t.nav.scheme}
						value={settings.scheme}
						onChange={(scheme) => updateSettings({ scheme })}
						options={SCHEMES.map((value) => ({
							value,
							label: (
								<>
									<Icon name={value} className="size-4" /> {t.nav.schemes[value]}
								</>
							),
						}))}
					/>
				</section>
				<section>
					<div className="label mb-3">{t.nav.language}</div>
					<Segmented
						label={t.nav.language}
						value={settings.locale}
						onChange={(locale) => updateSettings({ locale })}
						options={LOCALES.map((value) => ({ value, label: LOCALE_NAMES[value] }))}
					/>
				</section>
				<section className="rounded-card border-2 border-line p-4">
					<Switch
						checked={settings.share}
						onChange={(share) => updateSettings({ share })}
						label={t.profile.share}
						help={t.profile.shareHelp}
					/>
				</section>
				<section className="grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-4 gap-y-3">
					<Toggle
						on={settings.sound}
						icon={settings.sound ? "sound" : "mute"}
						label={t.nav.sound}
						onChange={(sound) => updateSettings({ sound })}
					/>
					<Volume
						label={t.nav.soundVolume}
						value={settings.soundVolume}
						disabled={!settings.sound}
						onChange={(soundVolume) => updateSettings({ soundVolume })}
						onCommit={() => sound.play("pop")}
					/>
					<Toggle on={musicOn} icon="music" label={t.nav.music} onChange={setMusic} />
					<Volume
						label={t.nav.musicVolume}
						value={settings.musicVolume}
						disabled={!musicOn}
						onChange={(musicVolume) => updateSettings({ musicVolume })}
					/>
				</section>
				<div className="sticky -bottom-6 z-10 -mx-6 -mb-6 bg-surface px-6 pt-3 pb-6">
					<Button size="lg" className="w-full" cue={null} onClick={onClose}>
						{t.common.done}
					</Button>
				</div>
			</div>
		</Sheet>
	);
}

function Volume({
	label,
	value,
	disabled,
	onChange,
	onCommit,
}: {
	label: string;
	value: number;
	disabled: boolean;
	onChange: (value: number) => void;
	onCommit?: () => void;
}) {
	return (
		<input
			type="range"
			min={0}
			max={1}
			step={0.05}
			value={value}
			disabled={disabled}
			aria-label={label}
			aria-valuetext={`${Math.round(value * 100)}%`}
			className="min-h-11 w-full min-w-0 cursor-pointer accent-accent disabled:cursor-not-allowed disabled:opacity-40"
			onChange={(e) => onChange(Number(e.target.value))}
			onPointerUp={onCommit}
			onKeyUp={onCommit}
		/>
	);
}

function Toggle({
	on,
	disabled = false,
	icon,
	label,
	onChange,
}: {
	on: boolean;
	disabled?: boolean;
	icon: IconName;
	label: string;
	onChange: (on: boolean) => void;
}) {
	return (
		<button
			type="button"
			aria-pressed={on}
			disabled={disabled}
			className={cx("chip min-h-11 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50", on && "bg-ink text-bg")}
			onClick={() => onChange(!on)}
		>
			<Icon name={icon} className="size-4" /> {label}
		</button>
	);
}

/** Live previews: each tile renders in its own style via a nested data-style. */
export function StylePicker({ value, onChange }: { value: StyleId; onChange: (s: StyleId) => void }) {
	const t = useT();
	const [ready, setReady] = useState(false);
	useEffect(() => {
		let current = true;
		loadAllStyles().then(
			() => current && setReady(true),
			() => undefined,
		);
		return () => {
			current = false;
		};
	}, []);
	return (
		<div className={cx("grid grid-cols-2 gap-3 sm:grid-cols-3", !ready && "invisible")}>
			{STYLE_IDS.map((id) => (
				<button
					key={id}
					type="button"
					data-style={id}
					onClick={() => {
						onChange(id);
						setTimeout(() => sound.play("pop"), 30);
					}}
					aria-pressed={value === id}
					className={cx(
						"group relative flex h-24 flex-col justify-between overflow-hidden rounded-card border p-3 text-left",
						value === id ? "ring-4 ring-accent" : "",
					)}
					style={{ background: "var(--s-bg)", color: "var(--s-ink)", borderColor: "var(--s-line)" }}
				>
					<span className="display text-lg leading-none">{t.nav.styles[id]}</span>
					<span className="flex gap-1">
						{["--s-accent", "--s-pop", "--s-sun", "--s-bot"].map((v) => (
							<span key={v} className="size-4 rounded-pill border border-ink/30" style={{ background: `var(${v})` }} />
						))}
					</span>
					<span className="btn btn-primary absolute right-2 bottom-2 px-2 py-1 text-xs">Aa</span>
				</button>
			))}
		</div>
	);
}

function Footer() {
	const t = useT();
	const spec = useStyle();
	const [clock, setClock] = useState(() => new Date());
	useEffect(() => {
		if (spec.shell !== "terminal") return;
		const timer = window.setInterval(() => setClock(new Date()), 1000);
		return () => window.clearInterval(timer);
	}, [spec.shell]);
	return (
		<footer
			className={cx(
				"mt-auto flex flex-wrap items-center justify-center gap-4 px-4 py-6 text-muted text-sm",
				spec.shell === "terminal" && "justify-between border-ink border-t-2 py-2 uppercase",
			)}
		>
			{spec.shell === "terminal" && (
				<span>
					SYS OK{DOT}
					{clock.toLocaleTimeString("de-CH")}
				</span>
			)}
			<span className="flex flex-wrap justify-center gap-4">
				<Link to="/about" className="hover:text-accent-ink">
					{t.legal.about}
				</Link>
				<Link to="/privacy" className="hover:text-accent-ink">
					{t.legal.privacy}
				</Link>
				<Link to="/terms" className="hover:text-accent-ink">
					{t.legal.terms}
				</Link>
				<a href="https://publicai.co" className="hover:text-accent-ink" target="_blank" rel="noreferrer">
					Public AI
				</a>
			</span>
			<span className="flex items-center gap-2">
				<SwissFlag className="size-4 shrink-0" />
				{t.legal.madeIn}
			</span>
		</footer>
	);
}
