import { area, curveMonotoneX, max as d3max, line, scaleLinear, scaleTime } from "d3";
import { motion } from "motion/react";
import { type ReactNode, useId, useMemo, useState } from "react";
import { useStyle } from "../styles/StyleProvider";
import { cx } from "../ui/core";

/**
 * Sequential colour in the current style: one hue (the accent) from the
 * raised surface to full strength. `t` in [0, 1].
 */
export function seq(t: number, hue = "--s-accent"): string {
	const pct = Math.round(12 + Math.max(0, Math.min(1, t)) * 88);
	return `color-mix(in oklab, var(${hue}) ${pct}%, var(--s-raised))`;
}

/**
 * Diverging colour for "how well Apertus did": caught (good) on one side,
 * passed as human (bot) on the other, neutral line colour at 0.5.
 */
export function diverging(score: number): string {
	const d = Math.max(-1, Math.min(1, (score - 0.5) * 2));
	const pole = d < 0 ? "--s-good" : "--s-bot";
	const pct = Math.round(Math.abs(d) * 85 + 10);
	return `color-mix(in oklab, var(${pole}) ${pct}%, var(--s-raised))`;
}

export function ChartCard({
	title,
	help,
	children,
	className,
	delay = 0,
}: {
	title: ReactNode;
	help?: ReactNode;
	children: ReactNode;
	className?: string;
	delay?: number;
}) {
	const spec = useStyle();
	return (
		<motion.section
			className={cx("card p-5", className)}
			initial={{ opacity: 0, y: spec.motion.distance }}
			whileInView={{ opacity: 1, y: 0 }}
			viewport={{ once: true, margin: "-40px" }}
			transition={{ ...spec.motion.enter, delay }}
		>
			<h2 className="text-xl">{title}</h2>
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
							style={{ background: d.color ?? "var(--s-accent)" }}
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

export interface SeriesPoint {
	t: number;
	value: number;
}

const AREA_WIDTH = 640;
const AREA_PAD = { l: 8, r: 8, t: 12, b: 22 };

/** Area over time with a hover crosshair. One series, one axis. */
export function TimeArea({
	data,
	format,
	valueLabel,
	height = 180,
}: {
	data: SeriesPoint[];
	format: (t: number) => string;
	valueLabel: (v: number) => ReactNode;
	height?: number;
}) {
	const id = useId();
	const [hover, setHover] = useState<SeriesPoint | null>(null);
	const geo = useMemo(() => {
		if (data.length === 0) return null;
		const first = data[0] as SeriesPoint;
		const last = data[data.length - 1] as SeriesPoint;
		const x = scaleTime()
			.domain([first.t, last.t === first.t ? first.t + 3600_000 : last.t])
			.range([AREA_PAD.l, AREA_WIDTH - AREA_PAD.r]);
		const y = scaleLinear()
			.domain([0, d3max(data, (d) => d.value) || 1])
			.nice()
			.range([height - AREA_PAD.b, AREA_PAD.t]);
		const a = area<SeriesPoint>()
			.x((d) => x(d.t))
			.y0(y(0))
			.y1((d) => y(d.value))
			.curve(curveMonotoneX);
		const l = line<SeriesPoint>()
			.x((d) => x(d.t))
			.y((d) => y(d.value))
			.curve(curveMonotoneX);
		return { x, y, area: a(data) ?? "", line: l(data) ?? "", ticks: x.ticks(4) };
	}, [data, height]);
	if (!geo) return null;
	return (
		<div className="relative">
			<svg
				viewBox={`0 0 ${AREA_WIDTH} ${height}`}
				className="h-auto w-full"
				onPointerMove={(e) => {
					const box = e.currentTarget.getBoundingClientRect();
					const t = geo.x.invert(((e.clientX - box.left) / box.width) * AREA_WIDTH).getTime();
					let best = data[0] as SeriesPoint;
					for (const d of data) if (Math.abs(d.t - t) < Math.abs(best.t - t)) best = d;
					setHover(best);
				}}
				onPointerLeave={() => setHover(null)}
				role="img"
			>
				<defs>
					<linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
						<stop offset="0%" stopColor="var(--s-accent)" stopOpacity={0.45} />
						<stop offset="100%" stopColor="var(--s-accent)" stopOpacity={0.02} />
					</linearGradient>
				</defs>
				<line x1={AREA_PAD.l} x2={AREA_WIDTH - AREA_PAD.r} y1={geo.y(0)} y2={geo.y(0)} stroke="var(--s-line)" opacity={0.5} />
				<motion.path d={geo.area} fill={`url(#${id})`} initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} />
				<motion.path
					d={geo.line}
					fill="none"
					stroke="var(--s-accent)"
					strokeWidth={2}
					initial={{ pathLength: 0 }}
					whileInView={{ pathLength: 1 }}
					viewport={{ once: true }}
					transition={{ duration: 1.2 }}
				/>
				{geo.ticks.map((t) => (
					<text key={t.getTime()} x={geo.x(t)} y={height - 4} textAnchor="middle" fontSize={11} fill="var(--s-muted)">
						{format(t.getTime())}
					</text>
				))}
				{hover && (
					<g pointerEvents="none">
						<line
							x1={geo.x(hover.t)}
							x2={geo.x(hover.t)}
							y1={AREA_PAD.t}
							y2={height - AREA_PAD.b}
							stroke="var(--s-ink)"
							strokeDasharray="3 3"
							opacity={0.5}
						/>
						<circle cx={geo.x(hover.t)} cy={geo.y(hover.value)} r={5} fill="var(--s-accent)" stroke="var(--s-surface)" strokeWidth={2} />
					</g>
				)}
			</svg>
			{hover && (
				<div className="card pointer-events-none absolute top-0 right-0 px-3 py-1.5 text-xs">
					<div className="label">{format(hover.t)}</div>
					<div className="font-mono">{valueLabel(hover.value)}</div>
				</div>
			)}
		</div>
	);
}

export interface HeatCell {
	row: string;
	col: string;
	value: number | null;
	n: number;
}

/** Rows × columns grid, colour per cell, size of sample in the tooltip. */
export function HeatGrid({
	rows,
	cols,
	cells,
	color,
	rowLabel,
	colLabel,
	tooltip,
}: {
	rows: string[];
	cols: string[];
	cells: HeatCell[];
	color: (v: number) => string;
	rowLabel: (r: string) => ReactNode;
	colLabel: (c: string) => ReactNode;
	tooltip: (c: HeatCell) => ReactNode;
}) {
	const map = new Map(cells.map((c) => [`${c.row}|${c.col}`, c]));
	const [hover, setHover] = useState<HeatCell | null>(null);
	return (
		<div className="relative overflow-x-auto">
			<table className="w-full border-separate border-spacing-[2px] text-xs">
				<thead>
					<tr>
						<th />
						{cols.map((c) => (
							<th key={c} className="h-24 align-bottom font-normal">
								<span className="inline-block origin-bottom-left translate-x-3 -rotate-45 whitespace-nowrap text-muted">{colLabel(c)}</span>
							</th>
						))}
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
										className="h-6 min-w-6 rounded-[4px]"
										style={{
											background: cell && cell.value !== null ? color(cell.value) : "transparent",
											outline: cell ? undefined : "1px dashed var(--s-line)",
											outlineOffset: -1,
										}}
										onPointerEnter={() => setHover(cell ?? { row: r, col: c, value: null, n: 0 })}
										onPointerLeave={() => setHover(null)}
									/>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
			{hover && <div className="card pointer-events-none sticky bottom-0 left-0 mt-2 inline-block px-3 py-2 text-xs">{tooltip(hover)}</div>}
		</div>
	);
}

/** Legend for a sequential or diverging scale. */
export function ScaleLegend({ stops, left, right }: { stops: string[]; left: ReactNode; right: ReactNode }) {
	return (
		<div className="mt-3 flex items-center gap-2 text-muted text-xs">
			<span>{left}</span>
			<span className="h-2.5 flex-1 rounded-pill" style={{ background: `linear-gradient(90deg, ${stops.join(",")})` }} />
			<span>{right}</span>
		</div>
	);
}
