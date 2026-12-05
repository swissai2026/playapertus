import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useState } from "react";
import type { AtlasData, EvidenceStory, Lens, Scope } from "../../shared/api";
import { CANTONS, type CantonCode, canton } from "../../shared/cantons";
import { TOPICS } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { ROUND_LEVELS, type RoundLevel } from "../../shared/levels";
import { pick } from "../../shared/locale";
import { isModel, MODEL_IDS, MODELS, modelLabel } from "../../shared/models";
import { Art } from "../art/scenes";
import { GameIcon } from "../games/icons";
import { useCantonName, useFormat, useLocale, useT } from "../i18n";
import { usePulse } from "../lib/pulse";
import { atlasQuery } from "../lib/queries";
import { Button, Card, Chip, cx, DOT, Segmented, Spinner } from "../ui/core";
import { Icon } from "../ui/icons";
import { Shell } from "../ui/Shell";
import {
	Bars,
	ChartCard,
	HeatGrid,
	KNOWLEDGE_STOPS,
	knowledge,
	knowledgeInk,
	Meter,
	Range,
	type RangeEnd,
	ScaleLegend,
	StatTile,
	seq,
	TimeBars,
} from "../viz/charts";
import { StoryCard } from "../viz/EvidenceStory";
import { Explorer } from "../viz/Explorer";
import { Leaderboard } from "../viz/Leaderboard";
import { Placements } from "../viz/Placements";
import { SwissMap } from "../viz/SwissMap";

export default function AtlasPage() {
	const t = useT();
	const [scope, setScope] = useState<Scope>("all");
	const [level, setLevel] = useState<RoundLevel | null>(null);
	const [model, setModel] = useState<string | null>(null);
	const atlas = useQuery(atlasQuery(scope, { level: level ?? undefined, model: model ?? undefined }));
	const simulated = atlas.data?.simulated ?? 0;
	const models = [...new Set(atlas.data?.compare.map((c) => c.model))];
	return (
		<Shell>
			<header className="mb-6">
				<h1 className="text-5xl sm:text-6xl">{t.atlas.title}</h1>
				<p className="mt-3 max-w-2xl text-lg text-muted">{t.atlas.subtitle}</p>
				<div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-3">
					{simulated > 0 && (
						<Filter label={t.atlas.scope.label}>
							<Segmented
								label={t.atlas.scope.label}
								value={scope}
								onChange={setScope}
								options={[
									{ value: "all", label: t.atlas.scope.all },
									{ value: "play", label: t.atlas.scope.play },
								]}
							/>
						</Filter>
					)}
					<Filter label={t.atlas.filter.level}>
						<Segmented
							label={t.atlas.filter.level}
							value={level ?? "all"}
							onChange={(v) => setLevel(v === "all" ? null : v)}
							options={[
								{ value: "all", label: t.atlas.filter.all },
								...ROUND_LEVELS.map((l) => ({ value: l, label: t.atlas.filter.levels[l] })),
							]}
						/>
					</Filter>
					{models.length > 1 && (
						<Filter label={t.atlas.filter.model}>
							<Segmented
								label={t.atlas.filter.model}
								value={model ?? "all"}
								onChange={(v) => setModel(v === "all" ? null : v)}
								options={[{ value: "all", label: t.atlas.filter.all }, ...models.map((m) => ({ value: m, label: modelLabel(m) }))]}
							/>
						</Filter>
					)}
				</div>
				{simulated > 0 && <p className="mt-3 max-w-2xl text-muted text-sm">{t.atlas.scope.note(simulated)}</p>}
			</header>
			{atlas.isLoading && (
				<div className="grid place-items-center gap-3 py-20 text-accent-ink" role="status">
					<Spinner />
					<span className="text-muted text-sm">{t.common.loading}</span>
				</div>
			)}
			{atlas.error && (
				<Card className="space-y-4 p-8 text-center" role="alert">
					<p className="text-bad">{t.common.error}</p>
					<Button variant="plain" onClick={() => atlas.refetch()}>
						{t.common.retry}
					</Button>
				</Card>
			)}
			{atlas.data && <AtlasBody data={atlas.data} scope={scope} level={level} model={model} />}
		</Shell>
	);
}

/** A short label above one control of the filter row. */
function Filter({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="space-y-1.5">
			<div className="label">{label}</div>
			{children}
		</div>
	);
}

/** Fewest rounds behind any number the page states as a finding. */
const MIN_SAMPLE = 10;

/** Ids of the sections the headline findings point to. */
const SECTION = { map: "atlas-map", knowledge: "atlas-knowledge", games: "atlas-games" } as const;

/** The weakest and strongest rows with enough rounds behind them, or null when there is no gap to report. */
function spread<T extends { score: number; n: number }>(rows: T[]): { low: T; high: T } | null {
	const solid = rows.filter((r) => r.n >= MIN_SAMPLE).sort((a, b) => a.score - b.score);
	const low = solid[0];
	const high = solid.at(-1);
	return low && high && high.score > low.score ? { low, high } : null;
}

function AtlasBody({ data, scope, level, model }: { data: AtlasData; scope: Scope; level: RoundLevel | null; model: string | null }) {
	const t = useT();
	const [selected, setSelected] = useState<CantonCode | null>(null);
	if (data.totals.rounds === 0) {
		return (
			<Card className="p-10 text-center">
				<Art scene="nodata" className="mx-auto mb-4 w-full max-w-sm" />
				<p className="display text-3xl">{t.atlas.noData}</p>
				<Link to="/" className="btn btn-primary mt-6 text-lg">
					{t.home.create}
				</Link>
			</Card>
		);
	}
	return (
		<div className="space-y-6">
			<Headline data={data} level={level} model={model} />

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
				<CantonMap data={data} selected={selected} onSelect={setSelected} />
				<div className="space-y-6">
					<CantonPanel data={data} selected={selected} onSelect={setSelected} />
					<LiveFeed />
				</div>
			</div>

			<Knowledge data={data} />

			<Lenses lenses={data.lenses} />

			<StoryWall title={t.atlas.slipsTitle} items={data.slips} />

			<Placements placements={data.placements} />

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<ModelsCompared data={data} />
				<Representation data={data} />
			</div>

			<MoreNumbers data={data} scope={scope} />

			<p className="text-center text-muted text-xs">{t.atlas.bfsSource}</p>
		</div>
	);
}

interface Finding {
	key: string;
	section: string;
	label: string;
	text: string;
	low: RangeEnd;
	high: RangeEnd;
}

/** The story in one screen: how often Apertus is right, then where it is strongest and weakest, each pointing to its chart. */
function Headline({ data, level, model }: { data: AtlasData; level: RoundLevel | null; model: string | null }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const enough = data.totals.rounds >= MIN_SAMPLE;
	const covers = [level && `${t.atlas.filter.level}: ${t.atlas.filter.levels[level]}`, model && modelLabel(model)]
		.filter(Boolean)
		.join(DOT);

	const end = (label: string, score: number): RangeEnd => ({ label, value: score, display: f.percent(score) });
	const findings: Finding[] = [];
	const add = <T extends { score: number; n: number }>(
		key: keyof typeof t.atlas.finding,
		section: string,
		rows: T[],
		name: (row: T) => string,
	) => {
		const s = spread(rows);
		if (!s) return;
		const copy = t.atlas.finding[key];
		findings.push({
			key,
			section,
			label: copy.label,
			text: copy.text(name(s.high), name(s.low)),
			low: end(name(s.low), s.low.score),
			high: end(name(s.high), s.high.score),
		});
	};
	add("canton", SECTION.map, data.byCanton, (r) => cantonName(r.canton));
	add("topic", SECTION.knowledge, data.byTopic, (r) => t.topic[r.topic] ?? r.topic);
	add("language", SECTION.knowledge, data.byLanguage, (r) => t.language[r.language] ?? r.language);
	add("game", SECTION.games, data.lenses, (r) => pick(GAMES[r.game].name, locale));

	return (
		<section className="card p-6 sm:p-8" aria-labelledby="atlas-finding">
			{covers && <p className="mb-2 font-semibold text-muted">{covers}</p>}
			<p id="atlas-finding" className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
				{enough ? (
					<>
						<span
							className="display text-7xl tabular-nums sm:text-8xl"
							style={{ color: data.totals.score < 0.5 ? "var(--s-bad)" : "var(--s-bot)" }}
						>
							{f.percent(data.totals.score)}
						</span>
						<span className="max-w-md text-xl sm:text-2xl">{t.atlas.headline(f.number(data.totals.rounds))}</span>
					</>
				) : (
					<span className="display text-3xl sm:text-4xl">
						{t.atlas.compare.notEnough} ({data.totals.rounds})
					</span>
				)}
			</p>
			<p className="mt-3 text-muted text-sm">
				{[
					`${f.number(data.totals.players)} ${t.atlas.players}`,
					`${data.totals.cantons}/26 ${t.atlas.cantons}`,
					`${data.totals.languages} ${t.atlas.languages}`,
					`${f.number(data.totals.answers)} ${t.atlas.answers}`,
				].join(DOT)}
			</p>
			{findings.length > 0 && (
				<ul className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
					{findings.map((x) => (
						<li key={x.key}>
							<button
								type="button"
								className="group flex size-full flex-col gap-3 rounded-card bg-raised p-4 text-left"
								onClick={() => document.getElementById(x.section)?.scrollIntoView({ behavior: "smooth", block: "start" })}
							>
								<span className="label flex items-center justify-between gap-2">
									{x.label}
									<Icon name="up" className="size-4 rotate-180 transition-transform group-hover:translate-y-0.5" />
								</span>
								<span className="flex-1 font-semibold text-lg leading-snug">{x.text}</span>
								<Range low={x.low} high={x.high} label={x.text} />
							</button>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

interface Selection {
	selected: CantonCode | null;
	onSelect: (code: CantonCode | null) => void;
}

function CantonMap({ data, selected, onSelect }: { data: AtlasData } & Selection) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const [metric, setMetric] = useState<"score" | "volume">("score");
	const by = new Map(data.byCanton.map((d) => [d.canton, d]));
	const perCapita = (code: CantonCode) => ((by.get(code)?.n ?? 0) / canton(code).population) * 100_000;
	const maxPer = Math.max(0.0001, ...CANTONS.map((c) => perCapita(c.code)));
	const s = spread(data.byCanton);
	return (
		<ChartCard
			id={SECTION.map}
			eyebrow={t.atlas.mapTitle}
			title={s ? t.atlas.finding.canton.text(cantonName(s.high.canton), cantonName(s.low.canton)) : t.atlas.mapTitle}
			help={metric === "score" ? t.atlas.mapHelp : t.atlas.perCapita}
		>
			<div className="mb-3">
				<Segmented
					label={t.atlas.mapTitle}
					value={metric}
					onChange={setMetric}
					options={[
						{ value: "score", label: t.atlas.knows },
						{ value: "volume", label: t.atlas.perCapita },
					]}
				/>
			</div>
			<SwissMap
				ariaLabel={t.atlas.mapTitle}
				labels
				zoomable
				selected={selected}
				onSelect={(c) => onSelect(c === selected ? null : c)}
				fill={(code) => {
					const d = by.get(code);
					if (!d) return null;
					return metric === "score" ? knowledge(d.score) : seq(perCapita(code) / maxPer);
				}}
				tooltip={(code) => {
					const d = by.get(code);
					return (
						<>
							<div className="font-bold">{cantonName(code)}</div>
							<div className="text-muted">
								{d ? `${d.n} ${t.atlas.rounds}${DOT}${t.atlas.knowsShare(f.percent(d.score))}` : t.atlas.noData}
							</div>
						</>
					);
				}}
			/>
			{metric === "score" ? (
				<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.atlas.slipsEnd} right={t.atlas.knowsEnd} />
			) : (
				<ScaleLegend stops={[seq(0), seq(1)]} left="0" right={f.number(Math.round(maxPer * 10) / 10)} />
			)}
		</ChartCard>
	);
}

/** Beside the map: the selected canton up close, or the cantons with enough rounds where Apertus is weakest and strongest. */
function CantonPanel({ data, selected, onSelect }: { data: AtlasData } & Selection) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	if (selected) {
		const d = data.byCanton.find((c) => c.canton === selected);
		const topics = data.cantonTopic.filter((c) => c.canton === selected).sort((a, b) => a.score - b.score);
		return (
			<ChartCard
				title={
					<span className="flex items-center gap-2">
						<Chip tone="accent">{selected}</Chip> {cantonName(selected)}
					</span>
				}
				help={`${f.number(canton(selected).population)} ${t.atlas.population}`}
			>
				<AnimatePresence mode="wait">
					<motion.div key={selected} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
						{d ? (
							<>
								<p className="display text-4xl" style={{ color: d.score < 0.5 ? "var(--s-bad)" : "var(--s-bot)" }}>
									{t.atlas.knowsShare(f.percent(d.score))}
									<span className="ml-2 align-middle font-body text-base text-muted">
										{d.n} {t.atlas.rounds}
									</span>
								</p>
								<Bars
									data={topics.map((c) => ({
										key: c.topic,
										label: t.topic[c.topic] ?? c.topic,
										value: c.score,
										display: f.percent(c.score),
										color: knowledge(c.score),
										tooltip: `${c.n} ${t.atlas.rounds}`,
									}))}
									max={1}
								/>
							</>
						) : (
							<p className="text-muted">{t.atlas.noData}</p>
						)}
						<Button variant="ghost" size="sm" onClick={() => onSelect(null)}>
							<Icon name="close" className="size-4" /> {t.common.close}
						</Button>
					</motion.div>
				</AnimatePresence>
			</ChartCard>
		);
	}
	const ranked = data.byCanton.filter((c) => c.n >= MIN_SAMPLE).sort((a, b) => a.score - b.score);
	const listed = Math.min(rowsFor(4, 3), Math.floor(ranked.length / 2));
	const row = (c: (typeof ranked)[number]) => (
		<li key={c.canton}>
			<button
				type="button"
				className="flex min-h-11 w-full items-center gap-3 rounded-control px-2 text-left hover:bg-raised"
				onClick={() => onSelect(c.canton)}
			>
				<span className="size-4 shrink-0 rounded-[4px]" style={{ background: knowledge(c.score) }} />
				<span className="flex-1 truncate">{cantonName(c.canton)}</span>
				<span className="font-mono text-sm tabular-nums">{f.percent(c.score)}</span>
			</button>
		</li>
	);
	return (
		<ChartCard title={t.atlas.weakest} help={t.atlas.tapCanton}>
			{listed === 0 ? (
				<p className="text-muted">{t.atlas.compare.notEnough}</p>
			) : (
				<>
					<ul>{ranked.slice(0, listed).map(row)}</ul>
					<h3 className="mt-5 mb-1 text-lg">{t.atlas.strongest}</h3>
					<ul>{ranked.slice(-listed).reverse().map(row)}</ul>
				</>
			)}
		</ChartCard>
	);
}

/** New rounds as they are played; hidden until the first one arrives. */
function LiveFeed() {
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const items = usePulse().slice(0, 4);
	if (items.length === 0) return null;
	return (
		<ChartCard
			title={
				<span className="flex items-center gap-2">
					<span className="relative flex size-2.5">
						<span className="absolute inline-flex size-full animate-ping rounded-full bg-good opacity-75" />
						<span className="relative inline-flex size-2.5 rounded-full bg-good" />
					</span>
					{t.atlas.liveTitle}
				</span>
			}
		>
			<ul className="space-y-3">
				<AnimatePresence initial={false}>
					{items.map((e) => (
						<motion.li
							key={e.id}
							layout
							initial={{ opacity: 0, x: 30, scale: 0.9 }}
							animate={{ opacity: 1, x: 0, scale: 1 }}
							className="flex gap-3 text-sm"
						>
							<GameIcon game={e.game} className="size-8 shrink-0" />
							<div className="min-w-0">
								<div className="truncate font-semibold">“{e.modelOutput}”</div>
								<div className="text-muted text-xs">
									{pick(GAMES[e.game].name, locale)}
									{DOT}
									{e.canton ?? "CH"}
									{DOT}
									{t.outcome[e.outcome] ?? e.outcome}
									{DOT}
									{f.relative(e.createdAt)}
								</div>
							</div>
						</motion.li>
					))}
				</AnimatePresence>
			</ul>
		</ChartCard>
	);
}

/** Knowledge areas and languages side by side, weakest first, with what gave Apertus away underneath. */
function Knowledge({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const topics = spread(data.byTopic);
	const languages = spread(data.byLanguage);
	const topicName = (topic: string) => t.topic[topic] ?? topic;
	const languageName = (language: string) => t.language[language] ?? language;
	const bars = <T extends { score: number; n: number }>(rows: T[], key: (r: T) => string, label: (r: T) => string) =>
		[...rows]
			.sort((a, b) => a.score - b.score)
			.map((d) => ({
				key: key(d),
				label: label(d),
				value: d.score,
				display: d.n >= MIN_SAMPLE ? f.percent(d.score) : `${f.percent(d.score)}*`,
				color: knowledge(d.score),
				tooltip: `${d.n} ${t.atlas.rounds}`,
			}));
	const thin = [...data.byTopic, ...data.byLanguage].some((d) => d.n < MIN_SAMPLE);
	const reasons = data.byReason.slice(0, 3);
	return (
		<ChartCard
			id={SECTION.knowledge}
			eyebrow={t.atlas.knowledgeTitle}
			title={topics ? t.atlas.finding.topic.text(topicName(topics.high.topic), topicName(topics.low.topic)) : t.atlas.knowledgeTitle}
			help={
				languages
					? `${t.atlas.finding.language.text(languageName(languages.high.language), languageName(languages.low.language))}.`
					: undefined
			}
		>
			<div className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
				<div>
					<h3 className="label mb-2">{t.atlas.topicsTitle}</h3>
					<Bars
						data={bars(
							data.byTopic,
							(d) => d.topic,
							(d) => topicName(d.topic),
						)}
						max={1}
					/>
				</div>
				<div>
					<h3 className="label mb-2">{t.atlas.languagesTitle}</h3>
					<Bars
						data={bars(
							data.byLanguage,
							(d) => d.language,
							(d) => languageName(d.language),
						)}
						max={1}
					/>
				</div>
			</div>
			<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.atlas.slipsEnd} right={t.atlas.knowsEnd} />
			{thin && <p className="mt-2 text-muted text-xs">{t.atlas.thin(MIN_SAMPLE)}</p>}
			{reasons.length > 0 && (
				<p className="mt-4 flex flex-wrap items-center gap-2 border-line/30 border-t pt-4 text-sm">
					<span className="font-semibold">{t.atlas.reasonsTitle}:</span>
					{reasons.map((r) => (
						<Chip key={r.reason} tone="bad">
							{t.reason[r.reason] ?? r.reason} <span className="font-mono tabular-nums">×{r.n}</span>
						</Chip>
					))}
				</p>
			)}
		</ChartCard>
	);
}

/** Every game as a lens on Apertus: its own success measure as a tile, strongest first. */
function Lenses({ lenses }: { lenses: Lens[] }) {
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const name = (l: Lens) => pick(GAMES[l.game].name, locale);
	const ordered = lenses.filter((l) => l.game in GAMES).sort((a, b) => b.score - a.score);
	const s = spread(ordered);
	if (ordered.length === 0) return null;
	return (
		<ChartCard
			id={SECTION.games}
			eyebrow={t.atlas.lensesTitle}
			title={s ? t.atlas.finding.game.text(name(s.high), name(s.low)) : t.atlas.lensesTitle}
			help={t.atlas.lensesHelp}
		>
			{/* Four across when three would leave one card alone on the last row. */}
			<ul className={cx("grid grid-cols-1 gap-3 sm:grid-cols-2", ordered.length % 3 === 1 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
				{ordered.map((l) => {
					const solid = l.n >= MIN_SAMPLE;
					return (
						<li key={l.game} className="flex gap-3 rounded-card bg-raised p-4">
							<GameIcon game={l.game} className="size-10 shrink-0" />
							<div className="min-w-0 flex-1 space-y-1.5">
								<div className="font-semibold leading-tight">{name(l)}</div>
								<div className="flex items-center gap-3">
									<span className={cx("display text-3xl tabular-nums", !solid && "text-muted")}>{f.percent(l.score)}</span>
									<Meter value={l.score} label={`${name(l)}: ${f.percent(l.score)} ${t.atlas.lens[l.game]}`} className="flex-1" />
								</div>
								<div className="text-muted text-sm">{t.atlas.lens[l.game]}</div>
								<div className="text-muted text-xs">
									{solid ? `${l.n} ${t.atlas.rounds}` : `${t.atlas.compare.notEnough} (${l.n})`}
									{l.km !== null && `${DOT}${t.atlas.kmOff(l.km)}`}
								</div>
							</div>
						</li>
					);
				})}
			</ul>
		</ChartCard>
	);
}

/**
 * Accuracy per model and level as a grid of coloured cells, each with its sample size. Levels are never
 * averaged together: an easy round flatters Apertus, so only cells of one column compare fairly.
 */
function ModelsCompared({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const seen = new Set(data.compare.map((c) => c.model));
	const models = [...MODEL_IDS.filter((m) => seen.has(m)), ...[...seen].filter((m) => !isModel(m))];
	if (models.length === 0) return null;
	const short = (m: string) => {
		const known = MODELS.find((x) => x.id === m);
		return known ? `${known.version} · ${known.size}` : modelLabel(m);
	};
	const rows = [
		...(models.length > 1 ? [{ key: "all", label: t.atlas.compare.allModels, cells: data.byLevel }] : []),
		...models.map((m) => ({ key: m, label: short(m), cells: data.compare.filter((c) => c.model === m) })),
	];
	const leaders = ROUND_LEVELS.map((l) => {
		const solid = data.compare.filter((c) => c.level === l && c.n >= MIN_SAMPLE).sort((a, b) => b.score - a.score);
		return solid.length > 1 ? (solid[0]?.model ?? null) : null;
	});
	const named = leaders.filter((m): m is string => m !== null);
	const title =
		named.length < 2
			? t.atlas.compare.title
			: named.every((m) => m === named[0])
				? t.atlas.compare.leads(modelLabel(named[0] as string))
				: t.atlas.compare.split;
	return (
		<ChartCard eyebrow={t.atlas.compare.title} title={title} help={t.atlas.compare.help}>
			<table className="w-full table-fixed border-separate border-spacing-1 text-sm">
				<caption className="sr-only">{t.atlas.compare.title}</caption>
				<colgroup>
					<col />
					{ROUND_LEVELS.map((l) => (
						<col key={l} className="w-[22%] sm:w-24" />
					))}
				</colgroup>
				<thead>
					<tr>
						<th />
						{ROUND_LEVELS.map((l) => (
							<th key={l} scope="col" className="label pb-1 text-center font-normal">
								{t.atlas.filter.levels[l]}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((r) => (
						<tr key={r.key}>
							<th scope="row" className={cx("pr-2 text-left leading-tight", r.key === "all" ? "font-semibold" : "font-normal font-mono")}>
								{r.label}
							</th>
							{ROUND_LEVELS.map((l, i) => {
								const c = r.cells.find((x) => x.level === l);
								const solid = c && c.n >= MIN_SAMPLE;
								const lead = r.key !== "all" && leaders[i] === r.key;
								return (
									<td
										key={l}
										className={cx("h-12 rounded-[4px] text-center leading-tight", lead && "outline-2 outline-ink outline-offset-1")}
										style={
											solid
												? { background: knowledge(c.score), color: knowledgeInk(c.score) }
												: { outline: "1px dashed var(--s-line)", outlineOffset: -1 }
										}
										title={c ? `${c.n} ${t.atlas.rounds}` : t.atlas.noData}
									>
										{solid ? (
											<>
												<span className="block font-mono font-semibold tabular-nums">{f.percent(c.score)}</span>
												<span className="block font-mono text-[0.65rem] opacity-80">n={c.n}</span>
											</>
										) : (
											<span className="font-mono text-[0.65rem] text-muted">n={c?.n ?? 0}</span>
										)}
									</td>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
			<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.atlas.slipsEnd} right={t.atlas.knowsEnd} />
			<p className="mt-2 flex items-center gap-2 text-muted text-xs">
				<span className="inline-block size-3 shrink-0 rounded-[3px] outline-2 outline-ink" aria-hidden />
				{t.atlas.compare.legend(MIN_SAMPLE)}
			</p>
		</ChartCard>
	);
}

/** Players per inhabitant on the map, with the most active canton and the ones still missing as the finding. */
function Representation({ data }: { data: AtlasData }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const by = new Map(data.contributors.map((d) => [d.canton, d.n]));
	const rows = CANTONS.map((c) => ({ code: c.code, players: by.get(c.code) ?? 0, per: ((by.get(c.code) ?? 0) / c.population) * 100_000 }));
	const max = Math.max(0.0001, ...rows.map((r) => r.per));
	const top = rows.filter((r) => r.players >= MIN_SAMPLE).sort((a, b) => b.per - a.per)[0];
	const missing = rows.filter((r) => r.players === 0).length;
	return (
		<ChartCard
			eyebrow={t.atlas.representationTitle}
			title={top ? t.atlas.representationTop(cantonName(top.code)) : t.atlas.representationTitle}
			help={`${t.atlas.representationMissing(missing)} ${t.atlas.representationHelp}`}
		>
			<SwissMap
				ariaLabel={t.atlas.representationTitle}
				fill={(code) => seq((rows.find((r) => r.code === code)?.per ?? 0) / max, "--s-pop")}
				tooltip={(code) => {
					const r = rows.find((x) => x.code === code);
					return (
						<>
							<div className="font-bold">{cantonName(code)}</div>
							<div className="text-muted">
								{r?.players ?? 0} {t.atlas.players}
								{DOT}
								{f.number(canton(code).population)} {t.atlas.population}
							</div>
						</>
					);
				}}
			/>
			<ScaleLegend
				stops={[seq(0, "--s-pop"), seq(1, "--s-pop")]}
				left="0"
				right={`${f.number(Math.round(max * 10) / 10)} ${t.atlas.playersPerCapita}`}
			/>
		</ChartCard>
	);
}

/** Everything that backs the findings without being one, closed until asked for. */
function MoreNumbers({ data, scope }: { data: AtlasData; scope: Scope }) {
	const t = useT();
	const f = useFormat();
	const [open, setOpen] = useState(false);
	return (
		<section className="space-y-6">
			<button
				type="button"
				aria-expanded={open}
				onClick={() => setOpen(!open)}
				className="card flex w-full items-center justify-between gap-4 p-5 text-left"
			>
				<span>
					<span className="block text-2xl">{t.atlas.more.title}</span>
					<span className="mt-1 block text-muted text-sm">{t.atlas.more.help}</span>
				</span>
				<Icon name={open ? "minus" : "plus"} className="size-6 shrink-0" />
			</button>
			{open && (
				<>
					<ChartCard title={t.atlas.timelineTitle} help={t.atlas.timelineHelp}>
						<TimeBars
							data={data.timeline}
							format={(v, step) => (step < 86_400_000 ? `${f.date(v)} ${f.time(v)}` : f.date(v))}
							tooltip={(d, step) => (
								<>
									<div className="label">{step < 86_400_000 ? `${f.date(d.t)} ${f.time(d.t)}` : f.date(d.t)}</div>
									<div className="font-mono">
										{d.n} {t.atlas.rounds}
										{DOT}
										{t.atlas.knowsShare(f.percent(d.score))}
									</div>
								</>
							)}
						/>
						<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.atlas.slipsEnd} right={t.atlas.knowsEnd} />
					</ChartCard>
					<ChartCard title={t.atlas.gridTitle} help={t.atlas.gridHelp}>
						<CantonTopicGrid data={data} />
					</ChartCard>
					<Leaderboard scope={scope} />
					<Inference data={data} />
					{data.nailed.length > 0 && <StoryWall title={t.atlas.nailedTitle} items={data.nailed} />}
					<ChartCard title={t.atlas.explorer} help={t.atlas.licence}>
						<Explorer scope={scope} />
					</ChartCard>
				</>
			)}
		</section>
	);
}

function CantonTopicGrid({ data }: { data: AtlasData }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const cantons = [...new Set(data.cantonTopic.map((d) => d.canton))].sort();
	const topics = TOPICS.filter((topic) => data.cantonTopic.some((d) => d.topic === topic));
	return (
		<>
			<HeatGrid
				label={t.atlas.gridTitle}
				rows={cantons}
				cols={topics}
				cells={data.cantonTopic.map((d) => ({ row: d.canton, col: d.topic, value: d.score, n: d.n }))}
				color={knowledge}
				ink={knowledgeInk}
				rowLabel={(r) => r}
				colLabel={(c) => t.topic[c] ?? c}
				tooltip={(c) => (
					<>
						<span className="font-bold">
							{cantonName(c.row as CantonCode)}
							{DOT}
							{t.topic[c.col] ?? c.col}
						</span>{" "}
						<span className="text-muted">
							{c.value === null ? t.atlas.noData : `${c.n} ${t.atlas.rounds}${DOT}${t.atlas.knowsShare(f.percent(c.value))}`}
						</span>
					</>
				)}
			/>
			<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.atlas.slipsEnd} right={t.atlas.knowsEnd} />
		</>
	);
}

function Inference({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const i = data.inference;
	if (i.calls === 0) return null;
	return (
		<ChartCard title={t.atlas.inferenceTitle} help={t.atlas.inferenceHelp}>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<StatTile
					label={t.atlas.calls}
					value={f.number(i.calls)}
					sub={`${f.percent(i.failed / i.calls)} ${t.atlas.failed}${DOT}${i.retries} ${t.atlas.retries}`}
				/>
				<StatTile
					label={t.atlas.tokensIn}
					value={f.compact(i.promptTokens)}
					sub={i.cachedTokens ? `${f.compact(i.cachedTokens)} ${t.atlas.cached}` : undefined}
				/>
				<StatTile
					label={t.atlas.tokensOut}
					value={f.compact(i.completionTokens)}
					sub={i.reasoningTokens ? `${f.compact(i.reasoningTokens)} ${t.atlas.reasoning}` : undefined}
				/>
				<StatTile label={t.atlas.latency} value={`${(i.p50Latency / 1000).toFixed(1)}s`} sub={`p95 ${(i.p95Latency / 1000).toFixed(1)}s`} />
			</div>
			<div className="mt-5">
				<Bars
					data={i.byPurpose.map((p) => ({
						key: p.purpose,
						label: <span className="font-mono text-xs">{p.purpose}</span>,
						value: p.n,
						tooltip: `${(p.avgLatency / 1000).toFixed(1)}s${DOT}${f.compact(p.completionTokens)} ${t.atlas.tokensOut}`,
					}))}
				/>
			</div>
			<ul className="mt-4 space-y-1 font-mono text-muted text-xs">
				{data.byModel.map((m) => (
					<li key={m.model}>
						{modelLabel(m.model)}
						{DOT}
						{m.n} {t.atlas.rounds}
						{DOT}
						{t.atlas.knowsShare(f.percent(m.score))}
						{DOT}
						{f.date(m.first)}
					</li>
				))}
			</ul>
		</ChartCard>
	);
}

/** How many rows a list shows: fewer on a phone, where every row costs scrolling. */
const rowsFor = (wide: number, narrow: number) => (window.matchMedia("(min-width: 640px)").matches ? wide : narrow);

function StoryWall({ title, items }: { title: string; items: EvidenceStory[] }) {
	const t = useT();
	const [all, setAll] = useState(false);
	const [preview] = useState(() => rowsFor(3, 1));
	if (items.length === 0) return null;
	const shown = all ? items : items.slice(0, preview);
	return (
		<section>
			<h2 className="mb-4 text-2xl">{title}</h2>
			<div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
				{shown.map((e, i) => (
					<StoryCard key={e.id} story={e} delay={i * 0.03} />
				))}
			</div>
			{items.length > preview && !all && (
				<div className="mt-4 flex justify-center">
					<Button variant="plain" onClick={() => setAll(true)}>
						{t.common.showAll(items.length)}
					</Button>
				</div>
			)}
		</section>
	);
}
