import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import type { AtlasData, EvidenceCard } from "../../shared/api";
import { CANTONS, type CantonCode, canton } from "../../shared/cantons";
import { TOPICS } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { GameIcon } from "../games/icons";
import { useFormat, useLocale, useT } from "../i18n";
import { api } from "../lib/api";
import { usePulse } from "../lib/pulse";
import { Card, Chip, cx, Segmented, Spinner } from "../ui/core";
import { CountUp } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Shell } from "../ui/Shell";
import { Bars, ChartCard, diverging, HeatGrid, ScaleLegend, StatTile, seq, TimeArea } from "../viz/charts";
import { Explorer } from "../viz/Explorer";
import { type GraphLink, type GraphNode, KnowledgeGraph } from "../viz/KnowledgeGraph";
import { SwissMap } from "../viz/SwissMap";

export default function AtlasPage() {
	const t = useT();
	const atlas = useQuery({ queryKey: ["atlas"], queryFn: api.atlas, refetchInterval: 30_000 });
	return (
		<Shell>
			<header className="mb-8">
				<h1 className="text-5xl sm:text-6xl">{t.atlas.title}</h1>
				<p className="mt-3 max-w-2xl text-lg text-muted">{t.atlas.subtitle}</p>
			</header>
			{atlas.isLoading && (
				<div className="grid place-items-center py-20 text-accent">
					<Spinner />
				</div>
			)}
			{atlas.error && <p className="text-bad">{t.common.error}</p>}
			{atlas.data && <AtlasBody data={atlas.data} />}
		</Shell>
	);
}

function AtlasBody({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	if (data.totals.rounds === 0) {
		return (
			<Card className="p-10 text-center">
				<p className="display text-3xl">{t.atlas.noData}</p>
			</Card>
		);
	}
	return (
		<div className="space-y-6">
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
				<StatTile label={t.atlas.rounds} value={<CountUp value={data.totals.rounds} />} />
				<StatTile label={t.atlas.caughtRate} value={f.percent(1 - data.totals.score)} />
				<StatTile label={t.atlas.players} value={<CountUp value={data.totals.players} />} />
				<StatTile label={t.atlas.cantons} value={`${data.totals.cantons}/26`} />
				<StatTile label={t.atlas.languages} value={data.totals.languages} />
				<StatTile label={t.atlas.answers} value={<CountUp value={data.totals.answers} />} />
			</div>

			<div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
				<CantonMap data={data} />
				<LiveFeed />
			</div>

			<ChartCard title={t.atlas.graphTitle} help={t.atlas.graphHelp}>
				<Graph data={data} />
			</ChartCard>

			<div className="grid gap-6 lg:grid-cols-2">
				<ChartCard title={t.atlas.topicsTitle} help={t.atlas.scoreHelp}>
					<Bars
						data={[...data.byTopic]
							.sort((a, b) => a.score - b.score)
							.map((d) => ({
								key: d.topic,
								label: t.topic[d.topic] ?? d.topic,
								value: 1 - d.score,
								display: f.percent(1 - d.score),
								color: diverging(d.score),
								tooltip: `${d.n} ${t.atlas.rounds}`,
							}))}
						max={1}
					/>
				</ChartCard>
				<ChartCard title={t.atlas.reasonsTitle}>
					<Bars
						data={data.byReason.map((d) => ({ key: d.reason, label: t.reason[d.reason] ?? d.reason, value: d.n }))}
						empty={t.atlas.noData}
					/>
				</ChartCard>
			</div>

			<ChartCard title={t.atlas.timelineTitle}>
				<TimeArea
					data={data.timeline.map((d) => ({ t: d.t, value: d.n }))}
					format={(v) => `${f.date(v)} ${f.time(v)}`}
					valueLabel={(v) => `${v} ${t.atlas.rounds}`}
				/>
			</ChartCard>

			<Representation data={data} />

			<ChartCard title={t.atlas.gridTitle} help={t.atlas.scoreHelp}>
				<CantonTopicGrid data={data} />
			</ChartCard>

			<div className="grid gap-6 lg:grid-cols-3">
				<ChartCard title={t.atlas.languagesTitle}>
					<Bars
						data={data.byLanguage.map((d) => ({
							key: d.language,
							label: t.language[d.language] ?? d.language,
							value: 1 - d.score,
							display: f.percent(1 - d.score),
							color: diverging(d.score),
							tooltip: `${d.n} ${t.atlas.rounds}`,
						}))}
						max={1}
					/>
				</ChartCard>
				<GamesCard data={data} />
				<ChartCard title={t.atlas.modelsTitle}>
					<ul className="space-y-3">
						{data.byModel.map((m) => (
							<li key={m.model}>
								<div className="font-mono text-sm">{m.model}</div>
								<div className="text-muted text-xs">
									{m.n} {t.atlas.rounds} · {t.atlas.caughtRate} {f.percent(1 - m.score)} · {f.date(m.first)}
								</div>
							</li>
						))}
					</ul>
				</ChartCard>
			</div>

			<Inference data={data} />

			<EvidenceWall title={t.atlas.catchesTitle} items={data.catches} />
			{data.passes.length > 0 && <EvidenceWall title={t.atlas.passesTitle} items={data.passes} />}

			<ChartCard title={t.atlas.explorer} help={t.atlas.licence}>
				<Explorer />
			</ChartCard>

			<p className="text-center text-muted text-xs">{t.atlas.bfsSource}</p>
		</div>
	);
}

function CantonMap({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const [metric, setMetric] = useState<"score" | "volume">("score");
	const [selected, setSelected] = useState<CantonCode | null>(null);
	const by = new Map(data.byCanton.map((d) => [d.canton, d]));
	const perCapita = (code: CantonCode) => ((by.get(code)?.n ?? 0) / canton(code).population) * 100_000;
	const maxPer = Math.max(0.0001, ...CANTONS.map((c) => perCapita(c.code)));
	const detail = selected ? by.get(selected) : null;
	return (
		<ChartCard title={t.atlas.mapTitle} help={metric === "score" ? t.atlas.mapHelp : t.atlas.perCapita}>
			<div className="mb-3">
				<Segmented
					label={t.atlas.mapTitle}
					value={metric}
					onChange={setMetric}
					options={[
						{ value: "score", label: t.atlas.caughtRate },
						{ value: "volume", label: t.atlas.perCapita },
					]}
				/>
			</div>
			<SwissMap
				ariaLabel={t.atlas.mapTitle}
				labels
				selected={selected}
				onSelect={(c) => setSelected(c === selected ? null : c)}
				fill={(code) => {
					const d = by.get(code);
					if (!d) return null;
					return metric === "score" ? diverging(d.score) : seq(perCapita(code) / maxPer);
				}}
				tooltip={(code) => {
					const d = by.get(code);
					return (
						<>
							<div className="font-bold">{canton(code).name}</div>
							{d ? (
								<div className="text-muted">
									{d.n} {t.atlas.rounds} · {t.atlas.caughtRate} {f.percent(1 - d.score)}
								</div>
							) : (
								<div className="text-muted">{t.atlas.noData}</div>
							)}
							<div className="text-muted text-xs">
								{f.number(canton(code).population)} {t.atlas.population}
							</div>
						</>
					);
				}}
			/>
			{metric === "score" ? (
				<ScaleLegend stops={[diverging(0), diverging(0.5), diverging(1)]} left={t.games.impostor.caught} right={t.atlas.score} />
			) : (
				<ScaleLegend stops={[seq(0), seq(1)]} left="0" right={f.number(Math.round(maxPer * 10) / 10)} />
			)}
			<AnimatePresence>
				{selected && (
					<motion.div
						className="mt-4 flex items-center gap-3 text-sm"
						initial={{ opacity: 0, y: 8 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0 }}
					>
						<Chip tone="accent">{selected}</Chip>
						<span className="font-bold">{canton(selected).name}</span>
						<span className="text-muted">
							{detail ? `${detail.n} ${t.atlas.rounds} · ${t.atlas.caughtRate} ${f.percent(1 - detail.score)}` : t.atlas.noData}
						</span>
					</motion.div>
				)}
			</AnimatePresence>
		</ChartCard>
	);
}

function LiveFeed() {
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const items = usePulse();
	return (
		<ChartCard title={t.atlas.liveTitle} help={t.atlas.liveHelp}>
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
										{pick(GAMES[e.game].name, locale)} · {e.canton ?? "CH"} · {e.outcome} · {f.relative(e.createdAt)}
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

function Graph({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const { nodes, links } = useMemo(() => {
		const nodes: GraphNode[] = [];
		const links: GraphLink[] = [];
		for (const d of data.byTopic)
			nodes.push({ id: `t:${d.topic}`, label: t.topic[d.topic] ?? d.topic, kind: "topic", n: d.n, score: d.score });
		for (const d of data.byCanton) nodes.push({ id: `c:${d.canton}`, label: d.canton, kind: "canton", n: d.n, score: d.score });
		const reasons = new Map<string, number>();
		for (const d of data.topicReason) reasons.set(d.reason, (reasons.get(d.reason) ?? 0) + d.n);
		for (const [reason, n] of reasons) nodes.push({ id: `r:${reason}`, label: t.reason[reason] ?? reason, kind: "reason", n });
		for (const d of data.cantonTopic) links.push({ source: `c:${d.canton}`, target: `t:${d.topic}`, n: d.n });
		for (const d of data.topicReason) links.push({ source: `t:${d.topic}`, target: `r:${d.reason}`, n: d.n });
		return { nodes, links };
	}, [data, t]);
	return (
		<KnowledgeGraph
			nodes={nodes}
			links={links}
			tooltip={(n) => (
				<>
					<div className="font-bold">{n.kind === "canton" ? canton(n.label as CantonCode).name : n.label}</div>
					<div className="text-muted">
						{n.n} {t.atlas.rounds}
						{n.score !== undefined && ` · ${t.atlas.caughtRate} ${f.percent(1 - n.score)}`}
					</div>
				</>
			)}
		/>
	);
}

function Representation({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const by = new Map(data.contributors.map((d) => [d.canton, d.n]));
	const rows = CANTONS.map((c) => ({
		code: c.code,
		per: ((by.get(c.code) ?? 0) / c.population) * 100_000,
		players: by.get(c.code) ?? 0,
		population: c.population,
	}));
	const max = Math.max(0.0001, ...rows.map((r) => r.per));
	return (
		<ChartCard title={t.atlas.representationTitle} help={t.atlas.representationHelp}>
			<div className="grid gap-6 lg:grid-cols-2">
				<SwissMap
					ariaLabel={t.atlas.representationTitle}
					fill={(code) => seq((rows.find((r) => r.code === code)?.per ?? 0) / max, "--s-pop")}
					tooltip={(code) => {
						const r = rows.find((x) => x.code === code);
						return (
							<>
								<div className="font-bold">{canton(code).name}</div>
								<div className="text-muted">
									{r?.players ?? 0} {t.atlas.players} · {f.number(canton(code).population)} {t.atlas.population}
								</div>
							</>
						);
					}}
				/>
				<Bars
					data={[...rows]
						.sort((a, b) => b.population - a.population)
						.slice(0, 12)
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
			</div>
		</ChartCard>
	);
}

function CantonTopicGrid({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const cantons = [...new Set(data.cantonTopic.map((d) => d.canton))].sort();
	const topics = TOPICS.filter((topic) => data.cantonTopic.some((d) => d.topic === topic));
	return (
		<>
			<HeatGrid
				rows={cantons}
				cols={topics}
				cells={data.cantonTopic.map((d) => ({ row: d.canton, col: d.topic, value: d.score, n: d.n }))}
				color={diverging}
				rowLabel={(r) => r}
				colLabel={(c) => t.topic[c] ?? c}
				tooltip={(c) => (
					<>
						<span className="font-bold">
							{c.row} · {t.topic[c.col] ?? c.col}
						</span>{" "}
						<span className="text-muted">
							{c.value === null ? t.atlas.noData : `${c.n} ${t.atlas.rounds} · ${t.atlas.caughtRate} ${f.percent(1 - c.value)}`}
						</span>
					</>
				)}
			/>
			<ScaleLegend stops={[diverging(0), diverging(0.5), diverging(1)]} left={t.games.impostor.caught} right={t.atlas.score} />
		</>
	);
}

function GamesCard({ data }: { data: AtlasData }) {
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	return (
		<ChartCard title={t.atlas.gamesTitle}>
			<ul className="space-y-3">
				{data.byGame.map((g) => (
					<li key={g.game} className="flex items-center gap-3">
						<GameIcon game={g.game} className="size-9" />
						<span className="flex-1 font-semibold">{pick(GAMES[g.game].name, locale)}</span>
						<span className="text-right text-xs">
							<span className="font-mono">{g.n}</span> <span className="text-muted">{t.atlas.rounds}</span>
							<br />
							<span className="text-muted">
								{t.atlas.caughtRate} {f.percent(1 - g.score)}
							</span>
						</span>
					</li>
				))}
			</ul>
		</ChartCard>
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
					value={<CountUp value={i.calls} />}
					sub={`${f.percent(i.failed / i.calls)} ${t.atlas.failed} · ${i.retries} ${t.atlas.retries}`}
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
						tooltip: `${(p.avgLatency / 1000).toFixed(1)}s · ${f.compact(p.completionTokens)} ${t.atlas.tokensOut}`,
					}))}
				/>
			</div>
			<p className="mt-3 font-mono text-muted text-xs">{i.byModel.map((m) => `${m.model} (${m.n})`).join(" · ")}</p>
		</ChartCard>
	);
}

function EvidenceWall({ title, items }: { title: string; items: EvidenceCard[] }) {
	const t = useT();
	const locale = useLocale();
	return (
		<section>
			<h2 className="mb-4 text-2xl">{title}</h2>
			<div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
				{items.map((e, i) => (
					<Card key={e.id} tiltKey={e.id} delay={i * 0.03} className="mb-4 break-inside-avoid p-4">
						<div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
							<GameIcon game={e.game} className="size-6" />
							<span className="font-semibold">{pick(GAMES[e.game].name, locale)}</span>
							{e.canton && <Chip>{e.canton}</Chip>}
							{e.reason && e.reason !== "none" && <Chip tone="bot">{t.reason[e.reason]}</Chip>}
						</div>
						<p className="text-muted text-sm">{e.prompt}</p>
						<p className={cx("display mt-2 text-xl leading-snug")}>“{e.modelOutput}”</p>
						{e.reactions > 0 && (
							<div className="mt-2 flex items-center gap-1 text-sm">
								<Icon name="laugh" className="size-4" /> {e.reactions}
							</div>
						)}
					</Card>
				))}
			</div>
		</section>
	);
}
