import { Link, useRouterState } from "@tanstack/react-router";
import { motion } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { LOCALES } from "../../shared/locale";
import { LOCALE_NAMES, useT } from "../i18n";
import { SCHEMES, updateSettings, useSettings } from "../lib/settings";
import { sound } from "../sound/engine";
import { useStyle } from "../styles/StyleProvider";
import { STYLE_IDS, STYLES, type StyleId } from "../styles/styles";
import { Backdrop } from "./Backdrop";
import { Button, cx, DOT, Segmented } from "./core";
import { Sheet } from "./feedback";
import { Icon, type IconName } from "./icons";

const NAV = [
	{ to: "/", key: "play" },
	{ to: "/daily", key: "daily" },
	{ to: "/atlas", key: "atlas" },
	{ to: "/me", key: "me" },
] as const;

/** Page frame. Each style arranges header, content and footer its own way. */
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
		<div className={cx("flex min-h-dvh flex-col", spec.shell === "terminal" && "p-2 sm:p-4")}>
			<Backdrop />
			<div className={cx("flex flex-1 flex-col", spec.shell === "terminal" && "border-2 border-double border-ink")}>
				<Header />
				<main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16">{children}</main>
				<Footer />
			</div>
		</div>
	);
}

function Wordmark() {
	const spec = useStyle();
	const t = useT();
	if (spec.shell === "terminal") return <span className="display text-2xl">&gt; APERTUS_PARTY</span>;
	if (spec.shell === "grid")
		return (
			<span className="display flex items-baseline gap-1 font-black text-2xl">
				<span className="inline-block size-4 bg-accent" />
				Apertus Party
			</span>
		);
	if (spec.shell === "cabinet") return <span className="display text-2xl text-accent-ink">APERTUS★PARTY</span>;
	return (
		<motion.span className="display text-2xl" whileHover={{ rotate: spec.motion.tilt ? -3 : 0 }}>
			{t.app.name}
		</motion.span>
	);
}

function Header() {
	const t = useT();
	const spec = useStyle();
	const path = useRouterState({ select: (s) => s.location.pathname });
	const [settingsOpen, setSettingsOpen] = useState(false);

	const navItems = NAV.map((n, i) => {
		const active = n.to === "/" ? path === "/" : path.startsWith(n.to);
		return (
			<Link
				key={n.to}
				to={n.to}
				onClick={() => sound.play("tap")}
				className={cx(
					"relative flex min-h-11 items-center px-3 font-bold transition-colors",
					spec.shell === "grid" && "px-0 font-display text-lg",
					spec.shell === "terminal" && "uppercase",
					active ? "text-accent-ink" : "text-ink hover:text-accent-ink",
				)}
			>
				{spec.shell === "grid" && <span className="mr-1 font-mono text-muted text-xs">0{i + 1}</span>}
				{spec.shell === "terminal" && (active ? "▸ " : "  ")}
				{t.nav[n.key]}
				{active && spec.shell !== "terminal" && spec.shell !== "grid" && (
					<motion.span
						layoutId="nav-underline"
						className="absolute inset-x-2 -bottom-0.5 h-1 rounded-pill bg-accent"
						transition={spec.motion.snap}
					/>
				)}
			</Link>
		);
	});

	return (
		<header
			className={cx(
				"sticky top-0 z-40 mb-6",
				spec.shell === "float" && "px-3 pt-3",
				spec.shell === "scatter" && "px-3 pt-3",
				spec.shell === "grid" && "border-ink border-b-2 bg-bg",
				spec.shell === "terminal" && "border-ink border-b-2 bg-bg",
				spec.shell === "cabinet" && "border-line border-b bg-bg/70 backdrop-blur",
			)}
		>
			<div
				className={cx(
					"mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-4 py-2",
					(spec.shell === "float" || spec.shell === "scatter") && "card px-4",
					spec.shell === "grid" && "py-4",
				)}
			>
				<Link to="/" className="mr-auto">
					<Wordmark />
				</Link>
				<nav className={cx("hidden items-center sm:flex", spec.shell === "grid" ? "gap-6" : "gap-1")}>{navItems}</nav>
				<button
					type="button"
					aria-label={t.nav.settings}
					onClick={() => setSettingsOpen(true)}
					className="btn btn-plain ml-2 px-3 py-2 text-sm"
				>
					<SettingsIcon />
				</button>
				<nav className="flex basis-full justify-center gap-1 sm:hidden">{navItems}</nav>
			</div>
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
				<section className="flex flex-wrap gap-2">
					<Toggle
						on={settings.sound}
						icon={settings.sound ? "sound" : "mute"}
						label={t.nav.sound}
						onChange={(sound) => updateSettings({ sound })}
					/>
					<Toggle
						on={settings.music && settings.sound}
						disabled={!settings.sound}
						icon="music"
						label={t.nav.music}
						onChange={(music) => updateSettings({ music })}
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
	return (
		<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
					<span className="display text-lg leading-none">{STYLES[id].name}</span>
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
		</footer>
	);
}
