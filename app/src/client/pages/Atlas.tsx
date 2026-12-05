import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useState } from "react";
import type { AtlasData, EvidenceStory, Lens, Scope } from "../../shared/api";
import { CANTONS, type CantonCode, canton } from "../../shared/cantons";
import { TOPICS } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { ROUND_LEVELS, type RoundLevel } from "../../shared/levels";
import { pick } from "../../shared/locale";
import { modelLabel } from "../../shared/models";
import { Art } from "../art/scenes";
import { GameIcon } from "../games/icons";
import { useCantonName, useFormat, useLocale, useT } from "../i18n";
import { usePulse } from "../lib/pulse";
import { atlasQuery } from "../lib/queries";
import { Button, Card, Chip, DOT, Segmented, Spinner } from "../ui/core";
import { CountUp } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Shell } from "../ui/Shell";
import {
	Bars,
	ChartCard,
	GroupedBars,
	HeatGrid,
	KNOWLEDGE_STOPS,
	knowledge,
	knowledgeInk,
	ScaleLegend,
	StatTile,
	seq,
	TimeBars,
} from "../viz/charts";
import { StoryBody, StoryCard } from "../viz/EvidenceStory";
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
			<header className="mb-8">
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

function AtlasBody({ data, scope, level, model }: { data: AtlasData; scope: Scope; level: RoundLevel | null; model: string | null }) {
	const t = useT();
	const f = useFormat();
	const [selected, setSelected] = useState<CantonCode | null>(null);
	if (data.totals.rounds === 0) {
		return (
			<Card className="p-10 text-center">
				<Art scene="nodata" className="mx-auto mb-4 w-full max-w-sm" />
				<p className="display text-3xl">{t.atlas.noData}</p>
			</Card>
		);
	}
	return (
		<div className="space-y-6">
			<Headline data={data} level={level} model={model} />

			<ModelsCompared data={data} />

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
				<CantonMap data={data} selected={selected} onSelect={setSelected} />
				<div className="space-y-6">
					<CantonPanel data={data} selected={selected} onSelect={setSelected} />
					<LiveFeed />
				</div>
			</div>

			<Lenses lenses={data.lenses} />

			<Placements placements={data.placements} />

			<Chapter>{t.atlas.chapterSlips}</Chapter>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<ChartCard title={t.atlas.topicsTitle} help={t.atlas.topicsHelp}>
					<Bars
						data={[...data.byTopic]
							.sort((a, b) => a.score - b.score)
							.map((d) => ({
								key: d.topic,
								label: t.topic[d.topic] ?? d.topic,
								value: d.score,
								display: f.percent(d.score),
								color: knowledge(d.score),
								tooltip: `${d.n} ${t.atlas.rounds}`,
							}))}
						max={1}
					/>
				</ChartCard>
				<ChartCard title={t.atlas.reasonsTitle}>
					<Bars
						data={data.byReason.slice(0, rowsFor(9, 5)).map((d) => ({
							key: d.reason,
							label: t.reason[d.reason] ?? d.reason,
							value: d.n,
							color: knowledge(0.1),
						}))}
						empty={t.atlas.noData}
					/>
				</ChartCard>
			</div>

			<ChartCard title={t.atlas.languagesTitle}>
				<Bars
					data={data.byLanguage.map((d) => ({
						key: d.language,
						label: t.language[d.language] ?? d.language,
						value: d.score,
						display: f.percent(d.score),
						color: knowledge(d.score),
						tooltip: `${d.n} ${t.atlas.rounds}`,
					}))}
					max={1}
				/>
			</ChartCard>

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

			<StoryWall title={t.atlas.slipsTitle} items={data.slips} />

			<Chapter>{t.atlas.chapterWho}</Chapter>

			<Representation data={data} />

			<Leaderboard scope={scope} />

			<Chapter>{t.atlas.chapterRaw}</Chapter>

			<Fold title={t.atlas.gridTitle} help={t.atlas.gridHelp}>
				<CantonTopicGrid data={data} />
			</Fold>

			<Inference data={data} />

			{data.nailed.length > 0 && <StoryWall title={t.atlas.nailedTitle} items={data.nailed} />}

			<Fold title={t.atlas.explorer} help={t.atlas.licence}>
				<Explorer scope={scope} />
			</Fold>

			<p className="text-center text-muted text-xs">{t.atlas.bfsSource}</p>
		</div>
	);
}

/** Fewest rounds before a topic or canton can be called the weakest. */
const MIN_SAMPLE = 5;

/** The finding first: how often Apertus is right and where it is weakest, then the size of the dataset. */
function Headline({ data, level, model }: { data: AtlasData; level: RoundLevel | null; model: string | null }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const weakest = <T extends { score: number; n: number }>(rows: T[]) => {
		const solid = rows.filter((r) => r.n >= MIN_SAMPLE);
		return [...(solid.length > 0 ? solid : rows)].sort((a, b) => a.score - b.score)[0];
	};
	const area = weakest(data.byTopic);
	const place = weakest(data.byCanton);
	const enough = data.totals.rounds >= MIN_SAMPLE;
	const covers = [level && `${t.atlas.filter.level}: ${t.atlas.filter.levels[level]}`, model && modelLabel(model)]
		.filter(Boolean)
		.join(DOT);
	return (
		<section className="space-y-4" aria-labelledby="atlas-finding">
			<div className="card p-6 sm:p-8">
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
				<ul className="mt-4 space-y-1 text-lg text-muted">
					{enough && area && <li>{t.atlas.headlineArea(t.topic[area.topic] ?? area.topic, f.percent(area.score))}</li>}
					{enough && place && <li>{t.atlas.headlineCanton(cantonName(place.canton), f.percent(place.score))}</li>}
				</ul>
			</div>
			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile label={t.atlas.players} value={<CountUp value={data.totals.players} />} />
				<StatTile label={t.atlas.cantons} value={`${data.totals.cantons}/26`} />
				<StatTile label={t.atlas.languages} value={data.totals.languages} />
				<StatTile label={t.atlas.answers} value={<CountUp value={data.totals.answers} />} />
			</div>
		</section>
	);
}

/**
 * Accuracy per model, split by level, with the number of rounds behind each bar. Levels are never averaged
 * together: an easy round flatters Apertus, so only bars of one level compare fairly.
 */
function ModelsCompared({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const models = [...new Set(data.compare.map((c) => c.model))];
	const levelBars = (rows: { level: RoundLevel; n: number; score: number }[]) =>
		ROUND_LEVELS.map((l) => {
			const row = rows.find((r) => r.level === l);
			const solid = row && row.n >= MIN_SAMPLE;
			return {
				key: l,
				label: t.atlas.filter.levels[l],
				value: solid ? row.score : null,
				display: solid ? `${f.percent(row.score)}  n = ${row.n}` : `${t.atlas.compare.notEnough}${row ? ` (n = ${row.n})` : ""}`,
			};
		});
	const groups = [
		...(models.length > 1 ? [{ key: "all", label: t.atlas.compare.allModels, bars: levelBars(data.byLevel) }] : []),
		...models.map((m) => ({ key: m, label: modelLabel(m), bars: levelBars(data.compare.filter((c) => c.model === m)) })),
	];
	return (
		<ChartCard title={t.atlas.compare.title} help={t.atlas.compare.help}>
			<GroupedBars groups={groups} legend={ROUND_LEVELS.map((l) => ({ key: l, label: t.atlas.filter.levels[l] }))} empty={t.atlas.noData} />
		</ChartCard>
	);
}

/** A card that starts closed on a phone, where long charts would bury the page, and open on wider screens. */
function Fold({ title, help, children }: { title: string; help: string; children: ReactNode }) {
	const t = useT();
	const [open, setOpen] = useState(() => window.matchMedia("(min-width: 640px)").matches);
	return (
		<ChartCard title={title} help={help}>
			<Button variant="plain" aria-expanded={open} onClick={() => setOpen(!open)}>
				{open ? t.common.hide : t.common.show}
			</Button>
			{open && <div className="mt-4">{children}</div>}
		</ChartCard>
	);
}

function Chapter({ children }: { children: string }) {
	return <h2 className="display pt-6 text-3xl sm:text-4xl">{children}</h2>;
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
	return (
		<ChartCard title={t.atlas.mapTitle} help={metric === "score" ? t.atlas.mapHelp : t.atlas.perCapita}>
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

/** Beside the map: the selected canton up close, or the cantons where Apertus is weakest and strongest. */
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
	const listed = rowsFor(4, 3);
	const ranked = [...data.byCanton].sort((a, b) => a.score - b.score);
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
		<ChartCard title={t.atlas.weakest}>
			<ul>{ranked.slice(0, listed).map(row)}</ul>
			{ranked.length > listed && (
				<>
					<h3 className="mt-5 mb-1 text-lg">{t.atlas.strongest}</h3>
					<ul>
						{ranked
							.slice(-Math.min(listed, ranked.length - listed))
							.reverse()
							.map(row)}
					</ul>
				</>
			)}
		</ChartCard>
	);
}

function LiveFeed() {
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const items = usePulse().slice(0, 4);
	return (
		<ChartCard title={t.atlas.liveTitle}>
			{items.length === 0 ? (
				<p className="flex items-center gap-2 text-muted text-sm">
					<span className="relative flex size-2.5">
						<span className="absolute inline-flex size-full animate-ping rounded-full bg-good opacity-75" />
						<span className="relative inline-flex size-2.5 rounded-full bg-good" />
					</span>
					{t.atlas.listening}
				</p>
			) : (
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
			)}
		</ChartCard>
	);
}

/** Every game as a lens on Apertus: its own success measure and the round where it slipped. */
function Lenses({ lenses }: { lenses: Lens[] }) {
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const ordered = Object.keys(GAMES).flatMap((id) => lenses.filter((l) => l.game === id));
	return (
		<ChartCard title={t.atlas.lensesTitle} help={t.atlas.lensesHelp}>
			<ul className="divide-y divide-line/30">
				{ordered.map((l) => (
					<li key={l.game} className="grid gap-4 py-5 first:pt-0 last:pb-0 md:grid-cols-[16rem_1fr]">
						<div className="flex items-start gap-3">
							<GameIcon game={l.game} className="size-12 shrink-0" />
							<div>
								<div className="font-semibold">{pick(GAMES[l.game].name, locale)}</div>
								<div className="display text-3xl" style={{ color: knowledge(l.score < 0.5 ? 0 : 1) }}>
									{f.percent(l.score)}
								</div>
								<div className="text-muted text-sm">{t.atlas.lens[l.game]}</div>
								<div className="mt-1 text-muted text-xs">
									{l.n} {t.atlas.rounds}
									{l.km !== null && `${DOT}${t.atlas.kmOff(l.km)}`}
								</div>
							</div>
						</div>
						{l.slip ? <Slip story={l.slip} /> : <p className="self-center text-muted">{t.atlas.noSlip}</p>}
					</li>
				))}
			</ul>
		</ChartCard>
	);
}

/** The slipped round of a game: open beside the score on wide screens, behind a button on a phone. */
function Slip({ story }: { story: EvidenceStory }) {
	const t = useT();
	const [open, setOpen] = useState(() => window.matchMedia("(min-width: 768px)").matches);
	return (
		<div className="space-y-3">
			<Button variant="plain" className="md:hidden" aria-expanded={open} onClick={() => setOpen(!open)}>
				{t.atlas.slipsTitle}
				<Icon name={open ? "minus" : "plus"} className="size-4" />
			</Button>
			{open && <SlipPreview story={story} />}
		</div>
	);
}

function SlipPreview({ story }: { story: EvidenceStory }) {
	const t = useT();
	return (
		<div className="rounded-card bg-raised p-4">
			<div className="mb-2 flex flex-wrap gap-2 text-xs">
				{story.canton && <Chip>{story.canton}</Chip>}
				<Chip tone="bad">{t.outcome[story.outcome] ?? story.outcome}</Chip>
			</div>
			<StoryBody story={story} />
		</div>
	);
}

function Representation({ data }: { data: AtlasData }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const by = new Map(data.contributors.map((d) => [d.canton, d.n]));
	const rows = CANTONS.map((c) => ({
		code: c.code,
		per: ((by.get(c.code) ?? 0) / c.population) * 100_000,
		players: by.get(c.code) ?? 0,
		population: c.population,
	}));
	const listed = rowsFor(12, 4);
	const max = Math.max(0.0001, ...rows.map((r) => r.per));
	return (
		<ChartCard title={t.atlas.representationTitle} help={t.atlas.representationHelp}>
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<div>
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
						right={`${f.number(Math.round(max * 10) / 10)} ${t.atlas.perCapita}`}
					/>
				</div>
				<div>
					<Bars
						data={[...rows]
							.sort((a, b) => b.population - a.population)
							.slice(0, listed)
							.map((r) => ({
								key: r.code,
								label: (
									<span>
										<span className="font-mono font-bold">{r.code}</span>{" "}
										<span className="text-muted text-xs">{f.compact(r.population)}</span>
									</span>
								),
								value: r.per,
								display: `${r.players}`,
								color: seq(0.85, "--s-pop"),
								tooltip: `${f.number(Math.round(r.per * 100) / 100)} ${t.atlas.perCapita}`,
							}))}
						max={max}
					/>
					<p className="mt-3 text-muted text-xs">{t.atlas.representationBars}</p>
				</div>
			</div>
		</ChartCard>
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
		<Fold title={t.atlas.inferenceTitle} help={t.atlas.inferenceHelp}>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<StatTile
					label={t.atlas.calls}
					value={<CountUp value={i.calls} />}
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
		</Fold>
	);
}

/** How many rows a list shows: fewer on a phone, where every row costs scrolling. */
const rowsFor = (wide: number, narrow: number) => (window.matchMedia("(min-width: 640px)").matches ? wide : narrow);

/** Stories shown before "Show all": fewer on a phone, where each one is a full screen of scrolling. */
const wallPreview = () => (window.matchMedia("(min-width: 640px)").matches ? 6 : 2);

function StoryWall({ title, items }: { title: string; items: EvidenceStory[] }) {
	const t = useT();
	const [all, setAll] = useState(false);
	const [preview] = useState(wallPreview);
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
