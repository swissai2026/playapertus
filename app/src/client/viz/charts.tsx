import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import { useStyle } from "../styles/StyleProvider";
import { cx, ScrollX } from "../ui/core";

/**
 * Sequential colour in the current style: one hue (the accent) from the
 * raised surface to full strength. `t` in [0, 1].
 */
export function seq(t: number, hue = "--s-accent"): string {
	const pct = Math.round(12 + Math.max(0, Math.min(1, t)) * 88);
	return `color-mix(in oklab, var(${hue}) ${pct}%, var(--s-raised))`;
}

/**
 * Diverging colour for how well Apertus knows something: slips (bad) at 0,
 * knows it (the Apertus colour) at 1, neutral surface at 0.5.
 */
export function knowledge(score: number): string {
	const d = Math.max(-1, Math.min(1, (score - 0.5) * 2));
	const pole = d < 0 ? "--s-bad" : "--s-bot";
	const pct = Math.round(Math.abs(d) * 85 + 10);
	return `color-mix(in oklab, var(${pole}) ${pct}%, var(--s-raised))`;
}

/** Readable text colour on top of `knowledge(score)`. */
export function knowledgeInk(score: number): string {
	if (score >= 0.88) return "var(--s-on-bot)";
	if (score <= 0.12) return "var(--s-on-bad, var(--s-bg))";
	return "var(--s-ink)";
}

export const KNOWLEDGE_STOPS = [knowledge(0), knowledge(0.5), knowledge(1)];

/** A faint edge in the line colour, so a fill near the neutral midpoint still shows its length. */
const EDGE = "inset 0 0 0 1px color-mix(in oklab, var(--s-line) 40%, transparent)";

/**
 * A card around one chart. With an `eyebrow`, the eyebrow names the chart and the title states its
 * finding in large type.
 */
export function ChartCard({
	id,
	eyebrow,
	title,
	help,
	children,
	className,
	delay = 0,
}: {
	id?: string;
	eyebrow?: ReactNode;
	title: ReactNode;
	help?: ReactNode;
	children: ReactNode;
	className?: string;
	delay?: number;
}) {
	const spec = useStyle();
	return (
		<motion.section
			id={id}
			className={cx("card min-w-0 scroll-mt-6 p-5", className)}
			initial={{ opacity: 0, y: spec.motion.distance }}
			whileInView={{ opacity: 1, y: 0 }}
			viewport={{ once: true, margin: "-40px" }}
			transition={{ ...spec.motion.enter, delay }}
		>
			{eyebrow && <div className="label mb-1">{eyebrow}</div>}
			<h2 className={eyebrow ? "text-2xl sm:text-3xl" : "text-xl"}>{title}</h2>
			{help && <p className="mt-1 text-muted text-sm">{help}</p>}
			<div className="mt-4">{children}</div>
		</motion.section>
	);
}

export function StatTile({ label, value, sub }: { label: ReactNode; value: ReactNode; sub?: ReactNode }) {
	return (
		<div className="card p-4">
			<div className="display text-4xl tabular-nums">{value}</div>
			<div className="label mt-1">{label}</div>
			{sub && <div className="mt-1 text-muted text-xs">{sub}</div>}
		</div>
	);
}

export interface BarDatum {
	key: string;
	label: ReactNode;
	value: number;
	/** Shown at the end of the bar; defaults to the value. */
	display?: ReactNode;
	/** Optional fill override, e.g. diverging by score. */
	color?: string;
	tooltip?: ReactNode;
}

/** Horizontal bars, sorted by the caller. Labels left, values right. */
export function Bars({ data, max, empty }: { data: BarDatum[]; max?: number; empty?: ReactNode }) {
	const top = max ?? Math.max(1, ...data.map((d) => d.value));
	const [hover, setHover] = useState<string | null>(null);
	if (data.length === 0) return <p className="text-muted">{empty}</p>;
	return (
		<ul className="space-y-1.5">
			{data.map((d, i) => (
				<li
					key={d.key}
					className="group relative grid grid-cols-[minmax(6rem,9rem)_1fr_auto] items-center gap-3 text-sm"
					onPointerEnter={() => setHover(d.key)}
					onPointerLeave={() => setHover(null)}
				>
					<span className="truncate">{d.label}</span>
					<span className="relative h-5">
						<motion.span
							className="absolute inset-y-0 left-0 rounded-r-[4px]"
							style={{ background: d.color ?? "var(--s-accent)", boxShadow: EDGE }}
							initial={{ width: 0 }}
							whileInView={{ width: `${Math.max(1.5, (d.value / top) * 100)}%` }}
							viewport={{ once: true }}
							transition={{ duration: 0.7, delay: i * 0.04, ease: [0.2, 0.8, 0.2, 1] }}
						/>
					</span>
					<span className="font-mono text-xs tabular-nums">{d.display ?? d.value}</span>
					{hover === d.key && d.tooltip && (
						<div className="card pointer-events-none absolute top-full left-1/3 z-10 mt-1 px-3 py-2 text-xs">{d.tooltip}</div>
					)}
				</li>
			))}
		</ul>
	);
}

export interface TimeBucket {
	t: number;
	n: number;
	score: number;
}

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Hourly buckets merged into days once the span is long enough to read by day. */
function rebucket(data: TimeBucket[], unit: "hour" | "day"): { buckets: TimeBucket[]; step: number } {
	if (unit === "day") return { buckets: data, step: DAY };
	const span = (data.at(-1)?.t ?? 0) - (data[0]?.t ?? 0);
	if (span < 3 * DAY) return { buckets: data, step: HOUR };
	const days = new Map<number, { n: number; sum: number }>();
	for (const d of data) {
		const t = Math.floor(d.t / DAY) * DAY;
		const day = days.get(t) ?? { n: 0, sum: 0 };
		day.n += d.n;
		day.sum += d.score * d.n;
		days.set(t, day);
	}
	return { buckets: [...days].map(([t, d]) => ({ t, n: d.n, score: d.sum / d.n })), step: DAY };
}

/** Fewest periods drawn, so a young dataset reads as a timeline rather than a few giant blocks. */
const MIN_SLOTS = 24;

/** Rounds per period as bars, each coloured by how well Apertus did in it. */
export function TimeBars({
	data,
	format,
	tooltip,
	unit = "hour",
	color = (d) => knowledge(d.score),
	height = 160,
}: {
	data: TimeBucket[];
	format: (t: number, step: number) => string;
	tooltip: (d: TimeBucket, step: number) => ReactNode;
	/** Granularity of `data`; hourly data turns into days over long spans. */
	unit?: "hour" | "day";
	color?: (d: TimeBucket) => string;
	height?: number;
}) {
	const [hover, setHover] = useState<TimeBucket | null>(null);
	const { buckets, step } = useMemo(() => rebucket(data, unit), [data, unit]);
	if (buckets.length === 0) return null;
	const last = (buckets.at(-1) as TimeBucket).t;
	const slots = Math.max(MIN_SLOTS, Math.round((last - (buckets[0] as TimeBucket).t) / step) + 1);
	const start = last - (slots - 1) * step;
	const top = Math.max(1, ...buckets.map((d) => d.n));
	const labels = [start, start + Math.floor(slots / 2) * step, last];
	return (
		<div className="relative">
			<div className="flex items-end gap-px" style={{ height }} role="img" aria-label={labels.map((t) => format(t, step)).join(" – ")}>
				{Array.from({ length: slots }, (_, i) => {
					const t = start + i * step;
					const d = buckets.find((b) => b.t === t);
					return (
						<div
							key={t}
							className="relative h-full flex-1"
							onPointerEnter={() => setHover(d ?? null)}
							onPointerLeave={() => setHover(null)}
						>
							{d && (
								<motion.div
									className="absolute inset-x-0 bottom-0 rounded-t-[3px]"
									style={{ background: color(d), outline: hover === d ? "2px solid var(--s-ink)" : undefined }}
									initial={{ height: 0 }}
									whileInView={{ height: `${Math.max(4, (d.n / top) * 100)}%` }}
									viewport={{ once: true }}
									transition={{ duration: 0.6, delay: Math.min(0.6, i * 0.01) }}
								/>
							)}
						</div>
					);
				})}
			</div>
			<div className="mt-2 flex justify-between text-muted text-xs">
				{labels.map((t) => (
					<span key={t}>{format(t, step)}</span>
				))}
			</div>
			{hover && <div className="card pointer-events-none absolute top-0 right-0 px-3 py-1.5 text-xs">{tooltip(hover, step)}</div>}
		</div>
	);
}

export interface HeatCell {
	row: string;
	col: string;
	value: number | null;
	n: number;
}

/** Rows × columns grid, colour per cell with the value written in it, size of sample in the tooltip. */
export function HeatGrid({
	rows,
	cols,
	cells,
	color,
	ink,
	rowLabel,
	colLabel,
	tooltip,
	label,
}: {
	label: string;
	rows: string[];
	cols: string[];
	cells: HeatCell[];
	color: (v: number) => string;
	/** Text colour that stays readable on `color(v)`. */
	ink?: (v: number) => string;
	rowLabel: (r: string) => ReactNode;
	colLabel: (c: string) => ReactNode;
	tooltip: (c: HeatCell) => ReactNode;
}) {
	const map = new Map(cells.map((c) => [`${c.row}|${c.col}`, c]));
	const [hover, setHover] = useState<HeatCell | null>(null);
	return (
		<ScrollX label={label} className="relative">
			<table className="w-full table-fixed border-separate border-spacing-[2px] text-xs">
				<colgroup>
					<col style={{ width: "3rem" }} />
					{cols.map((c) => (
						<col key={c} />
					))}
					<col style={{ width: "2.5rem" }} />
				</colgroup>
				<thead>
					<tr>
						<th />
						{cols.map((c) => (
							<th key={c} className="h-24 align-bottom font-normal">
								<span className="inline-block origin-bottom-left translate-x-3 -rotate-45 whitespace-nowrap text-muted">{colLabel(c)}</span>
							</th>
						))}
						<th />
					</tr>
				</thead>
				<tbody>
					{rows.map((r) => (
						<tr key={r}>
							<th className="pr-2 text-left font-mono font-semibold">{rowLabel(r)}</th>
							{cols.map((c) => {
								const cell = map.get(`${r}|${c}`);
								return (
									<td
										key={c}
										className="h-8 rounded-[4px] text-center font-mono font-semibold tabular-nums"
										style={{
											background: cell && cell.value !== null ? color(cell.value) : "transparent",
											color: cell && cell.value !== null ? ink?.(cell.value) : undefined,
											outline: cell ? undefined : "1px dashed var(--s-line)",
											outlineOffset: -1,
										}}
										onPointerEnter={() => setHover(cell ?? { row: r, col: c, value: null, n: 0 })}
										onPointerLeave={() => setHover(null)}
									>
										{cell && cell.value !== null ? Math.round(cell.value * 100) : ""}
									</td>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
			{hover && <div className="card pointer-events-none sticky bottom-0 left-0 mt-2 inline-block px-3 py-2 text-xs">{tooltip(hover)}</div>}
		</ScrollX>
	);
}

/** One share from 0 to 1 as a filled track, coloured by how well Apertus did. */
export function Meter({ value, label, className }: { value: number; label: string; className?: string }) {
	return (
		<div className={cx("h-2.5 rounded-pill bg-line/15", className)} role="img" aria-label={label}>
			<motion.div
				className="h-full rounded-pill"
				style={{ background: knowledge(value), boxShadow: EDGE }}
				initial={{ width: 0 }}
				whileInView={{ width: `${Math.max(3, value * 100)}%` }}
				viewport={{ once: true }}
				transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
			/>
		</div>
	);
}

export interface RangeEnd {
	label: ReactNode;
	value: number;
	display: ReactNode;
}

/**
 * The gap between the weakest and the strongest of a set, on one 0 to 100% track: a dot for each end,
 * joined by a bar, with both ends named below in text.
 */
export function Range({ low, high, label }: { low: RangeEnd; high: RangeEnd; label: string }) {
	const end = (e: RangeEnd, align: "left" | "right") => (
		<span className={cx("min-w-0", align === "right" && "text-right")}>
			<span className={cx("flex items-center gap-1.5", align === "right" && "flex-row-reverse")}>
				<span className="size-2.5 shrink-0 rounded-full" style={{ background: knowledge(e.value), boxShadow: EDGE }} />
				<span className="font-mono font-semibold text-ink tabular-nums">{e.display}</span>
			</span>
			<span className="block break-words">{e.label}</span>
		</span>
	);
	return (
		<div role="img" aria-label={label}>
			<div className="relative h-4">
				<div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-pill bg-line/15" />
				<motion.div
					className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-pill"
					style={{
						left: `${low.value * 100}%`,
						background: `linear-gradient(90deg, ${knowledge(low.value)}, ${knowledge(high.value)})`,
					}}
					initial={{ width: 0 }}
					whileInView={{ width: `${(high.value - low.value) * 100}%` }}
					viewport={{ once: true }}
					transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
				/>
				{[low, high].map((e, i) => (
					<span
						key={i === 0 ? "low" : "high"}
						className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface"
						style={{ left: `${e.value * 100}%`, background: knowledge(e.value), boxShadow: "0 0 0 1px var(--s-line)" }}
					/>
				))}
			</div>
			<div className="mt-1.5 flex justify-between gap-3 text-muted text-xs">
				{end(low, "left")}
				{end(high, "right")}
			</div>
		</div>
	);
}

/** Legend for a sequential or diverging scale. */
export function ScaleLegend({
	stops,
	left,
	right,
	className = "mt-3",
}: {
	stops: string[];
	left: ReactNode;
	right: ReactNode;
	className?: string;
}) {
	return (
		<div className={cx("flex items-center gap-2 text-muted text-xs", className)}>
			<span>{left}</span>
			<span className="h-2.5 flex-1 rounded-pill" style={{ background: `linear-gradient(90deg, ${stops.join(",")})` }} />
			<span>{right}</span>
		</div>
	);
}
