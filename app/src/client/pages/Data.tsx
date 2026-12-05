import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { DataStats, EvidenceStory, Lens } from "../../shared/api";
import { CANTONS, type CantonCode, canton } from "../../shared/cantons";
import { TOPICS } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { ROUND_LEVELS } from "../../shared/levels";
import { pick } from "../../shared/locale";
import { isModel, MODEL_IDS, MODELS, type ModelId, modelLabel } from "../../shared/models";
import { Art } from "../art/scenes";
import { GameIcon } from "../games/icons";
import { useCantonName, useFormat, useLocale, useT } from "../i18n";
import { useLiveData } from "../lib/pulse";
import { dataQuery } from "../lib/queries";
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
	ScaleLegend,
	StatTile,
	seq,
	TimeBars,
} from "../viz/charts";
import { StoryCard } from "../viz/EvidenceStory";
import { Explorer } from "../viz/Explorer";
import { Leaderboard } from "../viz/Leaderboard";
import { cantonCentroid, SwissMap } from "../viz/SwissMap";

export default function DataPage() {
	const t = useT();
	const [model, setModel] = useState<ModelId | null>(null);
	const [played, setPlayed] = useState(false);
	const stats = useQuery(dataQuery(model, played));
	// The comparison always covers every model, so it lists the ones with rounds whatever is picked.
	const models = MODEL_IDS.filter((m) => stats.data?.compare.some((c) => c.model === m));
	return (
		<Shell>
			<header className="mb-6">
				<div className="flex items-center justify-between gap-4">
					<h1 className="text-5xl sm:text-6xl">{t.data.title}</h1>
					<a href="/api/dataset.json" className="btn btn-pop" download title={t.data.licence}>
						<Icon name="download" className="size-5" />
						<span className="max-sm:sr-only">{t.data.download}</span>
					</a>
				</div>
				<p className="mt-3 max-w-2xl text-lg text-muted">{t.data.subtitle}</p>
				<div className="mt-5 flex flex-wrap gap-x-6 gap-y-3">
					<Segmented
						label={t.data.source.label}
						value={played ? "played" : "all"}
						onChange={(v) => setPlayed(v === "played")}
						options={[
							{ value: "all", label: t.data.source.all },
							{ value: "played", label: t.data.source.played },
						]}
					/>
					{models.length > 1 && (
						/* On a phone the models stay on one row that scrolls out to the screen edge. */
						<Segmented
							className="min-w-0 max-sm:-mx-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 max-sm:[scrollbar-width:none] [&>*]:shrink-0 [&>*]:whitespace-nowrap"
							label={t.party.model}
							value={model ?? "all"}
							onChange={(v) => setModel(v === "all" ? null : v)}
							options={[{ value: "all", label: t.data.compare.allModels }, ...models.map((m) => ({ value: m, label: shortModel(m) }))]}
						/>
					)}
				</div>
			</header>
			{stats.isLoading && (
				<div className="grid place-items-center gap-3 py-20 text-accent-ink" role="status">
					<Spinner />
					<span className="text-muted text-sm">{t.common.loading}</span>
				</div>
			)}
			{stats.error && (
				<Card className="space-y-4 p-8 text-center" role="alert">
					<p className="text-bad">{t.common.error}</p>
					<Button variant="plain" onClick={() => stats.refetch()}>
						{t.common.retry}
					</Button>
				</Card>
			)}
			{stats.data && <DataBody data={stats.data} />}
		</Shell>
	);
}

/** A model as its version and size, e.g. "v1.5 · 70B". */
function shortModel(m: string): string {
	const known = MODELS.find((x) => x.id === m);
	return known ? `${known.version} · ${known.size}` : modelLabel(m);
}

/** Fewest rounds behind any number the page states as a finding. */
const MIN_SAMPLE = 10;

/** The weakest and strongest rows with enough rounds behind them, or null when there is no gap to report. */
function spread<T extends { score: number; n: number }>(rows: T[]): { low: T; high: T } | null {
	const solid = rows.filter((r) => r.n >= MIN_SAMPLE).sort((a, b) => a.score - b.score);
	const low = solid[0];
	const high = solid.at(-1);
	return low && high && high.score > low.score ? { low, high } : null;
}

function DataBody({ data }: { data: DataStats }) {
	const t = useT();
	useLiveData();
	if (data.totals.rounds === 0) {
		return (
			<Card className="p-10 text-center">
				<Art scene="nodata" className="mx-auto mb-4 w-full max-w-sm" />
				<p className="display text-3xl">{t.data.noData}</p>
				<Link to="/" className="btn btn-primary mt-6 text-lg">
					{t.home.create}
				</Link>
			</Card>
		);
	}
	return (
		<div className="space-y-6">
			<Totals data={data} />

			<CantonMap data={data} />

			<Knowledge data={data} />

			<Lenses lenses={data.lenses} />

			<StoryWall title={t.data.slipsTitle} items={data.slips} />

			<MoreNumbers data={data} />

			<p className="text-center text-muted text-xs">
				{data.simulated > 0 && `${t.data.simulated(data.simulated)} `}
				{t.data.bfsSource}
			</p>
		</div>
	);
}

/** The three numbers that sum up the page: how often Apertus is right, and how much play stands behind it. */
function Totals({ data }: { data: DataStats }) {
	const t = useT();
	const f = useFormat();
	const { score, rounds, cantons } = data.totals;
	const tiles = [
		{
			key: "score",
			value: rounds >= MIN_SAMPLE ? f.percent(score) : "-",
			label: t.data.knows,
			color: rounds >= MIN_SAMPLE ? (score < 0.5 ? "var(--s-bad)" : "var(--s-bot)") : undefined,
		},
		{ key: "rounds", value: f.compact(rounds), label: t.data.rounds },
		{ key: "cantons", value: `${cantons}/26`, label: t.data.cantons },
	];
	return (
		<ul className="grid grid-cols-3 gap-3">
			{tiles.map((x) => (
				<li key={x.key} className="card flex flex-col justify-between gap-1 p-3 sm:p-4">
					<span className="display text-2xl tabular-nums sm:text-5xl" style={{ color: x.color }}>
						{x.value}
					</span>
					<span className="label leading-tight">{x.label}</span>
				</li>
			))}
		</ul>
	);
}

/** Mix-up lines on the map: the heaviest ones only, so the map stays readable. */
const MAX_LINKS = 12;

/**
 * One map for the whole story: each canton coloured by how often Apertus gets it right, with arcs from where
 * speakers live to the canton Apertus placed them in instead.
 */
function CantonMap({ data }: { data: DataStats }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const by = new Map(data.byCanton.map((d) => [d.canton, d]));
	const s = spread(data.byCanton);
	const misses = data.placements
		.filter((p) => p.from !== p.to)
		.sort((a, b) => b.n - a.n)
		.slice(0, MAX_LINKS);
	const heaviest = misses[0]?.n ?? 1;
	return (
		<ChartCard
			eyebrow={t.data.mapTitle}
			title={s ? t.data.finding.canton(cantonName(s.high.canton), cantonName(s.low.canton)) : t.data.mapTitle}
		>
			<SwissMap
				ariaLabel={t.data.mapTitle}
				className="mx-auto max-w-3xl"
				labels
				fill={(code) => {
					const d = by.get(code);
					return d ? knowledge(d.score) : null;
				}}
				links={misses.map((p) => ({
					from: cantonCentroid(p.from),
					to: cantonCentroid(p.to),
					tone: "ink" as const,
					width: 1.5 + 3.5 * (p.n / heaviest),
					opacity: 0.55,
					arc: true,
				}))}
				pins={[...new Set(misses.map((p) => p.to))].map((code) => ({ id: code, at: cantonCentroid(code), tone: "ink" as const, size: 6 }))}
				tooltip={(code) => {
					const d = by.get(code);
					return (
						<>
							<div className="font-bold">{cantonName(code)}</div>
							<div className="text-muted">
								{d ? `${d.n} ${t.data.rounds}${DOT}${t.data.knowsShare(f.percent(d.score))}` : t.data.noData}
							</div>
						</>
					);
				}}
			/>
			<div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-2">
				<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.data.slipsEnd} right={t.data.knowsEnd} className="min-w-64 flex-1" />
				{misses.length > 0 && (
					<p className="flex items-center gap-2 text-muted text-xs">
						<svg className="h-3 w-6 shrink-0" viewBox="0 0 24 12" aria-hidden>
							<path d="M2 10Q12 0 22 10" fill="none" stroke="var(--s-ink)" strokeWidth="2.5" strokeLinecap="round" />
						</svg>
						{t.data.mixups(pick(GAMES.wherefrom.name, locale))}
					</p>
				)}
			</div>
		</ChartCard>
	);
}

/** Knowledge areas and languages side by side, weakest first, with what gave Apertus away underneath. */
function Knowledge({ data }: { data: DataStats }) {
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
				tooltip: `${d.n} ${t.data.rounds}`,
			}));
	const thin = [...data.byTopic, ...data.byLanguage].some((d) => d.n < MIN_SAMPLE);
	const reasons = data.byReason.slice(0, 3);
	return (
		<ChartCard
			eyebrow={t.data.knowledgeTitle}
			title={topics ? t.data.finding.topic(topicName(topics.high.topic), topicName(topics.low.topic)) : t.data.knowledgeTitle}
			help={
				languages ? `${t.data.finding.language(languageName(languages.high.language), languageName(languages.low.language))}.` : undefined
			}
		>
			<div className="grid grid-cols-1 gap-x-10 gap-y-6 md:grid-cols-2">
				<div>
					<h3 className="label mb-2">{t.data.topicsTitle}</h3>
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
					<h3 className="label mb-2">{t.data.languagesTitle}</h3>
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
			<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.data.slipsEnd} right={t.data.knowsEnd} />
			{thin && <p className="mt-2 text-muted text-xs">{t.data.thin(MIN_SAMPLE)}</p>}
			{reasons.length > 0 && (
				<p className="mt-4 flex flex-wrap items-center gap-2 border-line/30 border-t pt-4 text-sm">
					<span className="font-semibold">{t.data.reasonsTitle}:</span>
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
		<ChartCard eyebrow={t.data.lensesTitle} title={s ? t.data.finding.game(name(s.high), name(s.low)) : t.data.lensesTitle}>
			{/* Four across when three would leave one card alone on the last row. */}
			<ul className={cx("grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3", ordered.length % 3 === 1 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
				{ordered.map((l) => {
					const solid = l.n >= MIN_SAMPLE;
					return (
						// On a phone each game is one row: icon, name and measure, then the share.
						<li key={l.game} className="flex gap-3 rounded-card bg-raised p-4 max-sm:items-center max-sm:p-3">
							<GameIcon game={l.game} className="size-10 shrink-0" />
							<div className="min-w-0 flex-1 space-y-1.5 max-sm:space-y-0.5">
								<div className="font-semibold leading-tight">{name(l)}</div>
								<div className="flex items-center gap-3 max-sm:hidden">
									<span className={cx("display text-3xl tabular-nums", !solid && "text-muted")}>{f.percent(l.score)}</span>
									<Meter value={l.score} label={`${name(l)}: ${f.percent(l.score)} ${t.data.lens[l.game]}`} className="flex-1" />
								</div>
								<div className="text-muted text-sm">{t.data.lens[l.game]}</div>
								<div className="text-muted text-xs max-sm:hidden">
									{solid ? `${l.n} ${t.data.rounds}` : `${t.data.compare.notEnough} (${l.n})`}
									{l.km !== null && `${DOT}${t.data.kmOff(l.km)}`}
								</div>
							</div>
							<span className={cx("display text-2xl tabular-nums sm:hidden", !solid && "text-muted")}>{f.percent(l.score)}</span>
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
function ModelsCompared({ data }: { data: DataStats }) {
	const t = useT();
	const f = useFormat();
	const seen = new Set(data.compare.map((c) => c.model));
	const models = [...MODEL_IDS.filter((m) => seen.has(m)), ...[...seen].filter((m) => !isModel(m))];
	if (models.length === 0) return null;
	const rows = [
		...(models.length > 1 ? [{ key: "all", label: t.data.compare.allModels, cells: data.byLevel }] : []),
		...models.map((m) => ({ key: m, label: shortModel(m), cells: data.compare.filter((c) => c.model === m) })),
	];
	const leaders = ROUND_LEVELS.map((l) => {
		const solid = data.compare.filter((c) => c.level === l && c.n >= MIN_SAMPLE).sort((a, b) => b.score - a.score);
		return solid.length > 1 ? (solid[0]?.model ?? null) : null;
	});
	const named = leaders.filter((m): m is string => m !== null);
	const title =
		named.length < 2
			? t.data.compare.title
			: named.every((m) => m === named[0])
				? t.data.compare.leads(modelLabel(named[0] as string))
				: t.data.compare.split;
	return (
		<ChartCard eyebrow={t.data.compare.title} title={title}>
			<table className="w-full table-fixed border-separate border-spacing-1 text-sm">
				<caption className="sr-only">{t.data.compare.title}</caption>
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
								{t.data.levels[l]}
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
										title={c ? `${c.n} ${t.data.rounds}` : t.data.noData}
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
			<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.data.slipsEnd} right={t.data.knowsEnd} />
			<p className="mt-2 flex items-center gap-2 text-muted text-xs">
				<span className="inline-block size-3 shrink-0 rounded-[3px] outline-2 outline-ink" aria-hidden />
				{t.data.compare.legend(MIN_SAMPLE)}
			</p>
		</ChartCard>
	);
}

/** Players per inhabitant on the map, with the most active canton and the ones still missing as the finding. */
function Representation({ data }: { data: DataStats }) {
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
			eyebrow={t.data.representationTitle}
			title={top ? t.data.representationTop(cantonName(top.code)) : t.data.representationTitle}
			help={t.data.representationMissing(missing)}
		>
			<SwissMap
				ariaLabel={t.data.representationTitle}
				fill={(code) => seq((rows.find((r) => r.code === code)?.per ?? 0) / max, "--s-pop")}
				tooltip={(code) => {
					const r = rows.find((x) => x.code === code);
					return (
						<>
							<div className="font-bold">{cantonName(code)}</div>
							<div className="text-muted">
								{r?.players ?? 0} {t.data.players}
								{DOT}
								{f.number(canton(code).population)} {t.data.population}
							</div>
						</>
					);
				}}
			/>
			<ScaleLegend
				stops={[seq(0, "--s-pop"), seq(1, "--s-pop")]}
				left="0"
				right={`${f.number(Math.round(max * 10) / 10)} ${t.data.playersPerCapita}`}
			/>
		</ChartCard>
	);
}

/** Everything that backs the headline claims without being one, closed until asked for. */
function MoreNumbers({ data }: { data: DataStats }) {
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
					<span className="block text-2xl">{t.data.more.title}</span>
					<span className="mt-1 block text-muted text-sm">{t.data.more.help}</span>
				</span>
				<Icon name={open ? "minus" : "plus"} className="size-6 shrink-0" />
			</button>
			{open && (
				<>
					<ChartCard title={t.data.timelineTitle} help={t.data.timelineHelp}>
						<TimeBars
							data={data.timeline}
							format={(v, step) => (step < 86_400_000 ? `${f.date(v)} ${f.time(v)}` : f.date(v))}
							tooltip={(d, step) => (
								<>
									<div className="label">{step < 86_400_000 ? `${f.date(d.t)} ${f.time(d.t)}` : f.date(d.t)}</div>
									<div className="font-mono">
										{d.n} {t.data.rounds}
										{DOT}
										{t.data.knowsShare(f.percent(d.score))}
									</div>
								</>
							)}
						/>
						<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.data.slipsEnd} right={t.data.knowsEnd} />
					</ChartCard>
					<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
						<ModelsCompared data={data} />
						<Representation data={data} />
					</div>
					<ChartCard title={t.data.gridTitle} help={t.data.gridHelp}>
						<CantonTopicGrid data={data} />
					</ChartCard>
					<Leaderboard />
					<Inference data={data} />
					{data.nailed.length > 0 && <StoryWall title={t.data.nailedTitle} items={data.nailed} />}
					<ChartCard title={t.data.explorer} help={t.data.licence}>
						<Explorer />
					</ChartCard>
				</>
			)}
		</section>
	);
}

function CantonTopicGrid({ data }: { data: DataStats }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const cantons = [...new Set(data.cantonTopic.map((d) => d.canton))].sort();
	const topics = TOPICS.filter((topic) => data.cantonTopic.some((d) => d.topic === topic));
	return (
		<>
			<HeatGrid
				label={t.data.gridTitle}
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
							{c.value === null ? t.data.noData : `${c.n} ${t.data.rounds}${DOT}${t.data.knowsShare(f.percent(c.value))}`}
						</span>
					</>
				)}
			/>
			<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.data.slipsEnd} right={t.data.knowsEnd} />
		</>
	);
}

function Inference({ data }: { data: DataStats }) {
	const t = useT();
	const f = useFormat();
	const i = data.inference;
	if (i.calls === 0) return null;
	return (
		<ChartCard title={t.data.inferenceTitle} help={t.data.inferenceHelp}>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<StatTile
					label={t.data.calls}
					value={f.number(i.calls)}
					sub={`${f.percent(i.failed / i.calls)} ${t.data.failed}${DOT}${i.retries} ${t.data.retries}`}
				/>
				<StatTile
					label={t.data.tokensIn}
					value={f.compact(i.promptTokens)}
					sub={i.cachedTokens ? `${f.compact(i.cachedTokens)} ${t.data.cached}` : undefined}
				/>
				<StatTile
					label={t.data.tokensOut}
					value={f.compact(i.completionTokens)}
					sub={i.reasoningTokens ? `${f.compact(i.reasoningTokens)} ${t.data.reasoning}` : undefined}
				/>
				<StatTile label={t.data.latency} value={`${(i.p50Latency / 1000).toFixed(1)}s`} sub={`p95 ${(i.p95Latency / 1000).toFixed(1)}s`} />
			</div>
			<div className="mt-5">
				<Bars
					data={i.byPurpose.map((p) => ({
						key: p.purpose,
						label: <span className="font-mono text-xs">{p.purpose}</span>,
						value: p.n,
						tooltip: `${(p.avgLatency / 1000).toFixed(1)}s${DOT}${f.compact(p.completionTokens)} ${t.data.tokensOut}`,
					}))}
				/>
			</div>
			<ul className="mt-4 space-y-1 font-mono text-muted text-xs">
				{data.byModel.map((m) => (
					<li key={m.model}>
						{modelLabel(m.model)}
						{DOT}
						{m.n} {t.data.rounds}
						{DOT}
						{t.data.knowsShare(f.percent(m.score))}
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
