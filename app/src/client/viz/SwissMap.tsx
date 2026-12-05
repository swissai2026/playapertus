import { geoMercator, geoPath } from "d3";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { type CantonCode, cantonByBfs } from "../../shared/cantons";
import { useCantonName } from "../i18n";
import { cx } from "../ui/core";
// swisstopo generalized boundaries, simplified to 30% of their points and quantized to a 4000-step grid.
import topology from "./data/switzerland.json";

/** Fill for cantons without data: a faint tint of the ink, visible on any surface. */
const NEUTRAL = "color-mix(in oklab, var(--s-ink) 9%, var(--s-surface))";

const WIDTH = 960;
const HEIGHT = 610;

interface Shapes {
	cantons: (Feature<Geometry> & { code: CantonCode })[];
	lakes: Feature<Geometry>[];
	/** Canton borders where the main official language changes. */
	languageBorders: Geometry;
	path: ReturnType<typeof geoPath>;
	project: (lonLat: [number, number]) => [number, number];
}

let cached: Shapes | null = null;

function shapes(): Shapes {
	if (cached) return cached;
	const topo = topology as unknown as Topology<{ cantons: GeometryCollection; lakes: GeometryCollection; country: GeometryCollection }>;
	const cantons = (feature(topo, topo.objects.cantons) as FeatureCollection).features.map((f) => ({
		...f,
		code: cantonByBfs(Number(f.id))?.code as CantonCode,
	}));
	const lakes = (feature(topo, topo.objects.lakes) as FeatureCollection).features;
	const language = (g: { id?: string | number }) => cantonByBfs(Number(g.id))?.languages[0];
	const languageBorders = mesh(topo, topo.objects.cantons, (a, b) => a !== b && language(a) !== language(b));
	const projection = geoMercator().fitSize([WIDTH, HEIGHT], { type: "FeatureCollection", features: cantons });
	cached = {
		cantons,
		lakes,
		languageBorders,
		path: geoPath(projection),
		project: (p) => projection(p) as [number, number],
	};
	return cached;
}

export interface MapPin {
	id: string;
	at: [number, number];
	label?: ReactNode;
	/** Where the label sits; "below" keeps two labels on one spot apart. */
	labelAt?: "above" | "below";
	tone: "accent" | "pop" | "bot" | "good" | "ink";
	size?: number;
}

export interface SwissMapProps {
	/** Fill per canton; cantons without one use the neutral fill. */
	fill?: (code: CantonCode) => string | null;
	/** Tooltip content for a hovered canton. */
	tooltip?: (code: CantonCode) => ReactNode;
	onSelect?: (code: CantonCode) => void;
	selected?: CantonCode | null;
	pins?: MapPin[];
	/** Lines between two points, e.g. a guess and the truth. */
	links?: { from: [number, number]; to: [number, number]; tone: MapPin["tone"]; width?: number }[];
	labels?: boolean;
	/** Draw the borders between language regions (by each canton's main official language). */
	languageBorders?: boolean;
	className?: string;
	ariaLabel: string;
}

const TONES: Record<MapPin["tone"], string> = {
	accent: "var(--s-accent)",
	pop: "var(--s-pop)",
	bot: "var(--s-bot)",
	good: "var(--s-good)",
	ink: "var(--s-ink)",
};

export function cantonCentroid(code: CantonCode): [number, number] {
	const s = shapes();
	const f = s.cantons.find((c) => c.code === code);
	return f ? (s.path.centroid(f) as [number, number]) : [0, 0];
}

export function projectLonLat(lonLat: [number, number]): [number, number] {
	return shapes().project(lonLat);
}

/**
 * Switzerland by canton, from swisstopo boundaries. Used as a choropleth,
 * a canton picker and a board for guesses.
 */
export function SwissMap({
	fill,
	tooltip,
	onSelect,
	selected,
	pins = [],
	links = [],
	labels = false,
	languageBorders = false,
	className,
	ariaLabel,
}: SwissMapProps) {
	const cantonName = useCantonName();
	const s = useMemo(shapes, []);
	const [hover, setHover] = useState<{ code: CantonCode; x: number; y: number } | null>(null);
	return (
		<div className={cx("relative", className)}>
			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				className="h-auto w-full overflow-visible"
				role={onSelect ? "group" : "img"}
				aria-label={ariaLabel}
			>
				<g>
					{s.cantons.map((c) => {
						const d = s.path(c) ?? "";
						const isSelected = selected === c.code;
						const isHover = hover?.code === c.code;
						return (
							<path
								key={c.code}
								d={d}
								fill={fill?.(c.code) ?? NEUTRAL}
								stroke="var(--s-surface)"
								strokeWidth={isSelected ? 0 : 1.5}
								strokeLinejoin="round"
								className={cx(
									"outline-none transition-[filter,opacity] duration-150 focus-visible:stroke-ink focus-visible:[stroke-width:3px]",
									onSelect && "cursor-pointer",
									isHover && "brightness-110",
								)}
								onPointerMove={(e) => {
									const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
									setHover({ code: c.code, x: e.clientX - box.left, y: e.clientY - box.top });
								}}
								onPointerLeave={() => setHover(null)}
								onClick={() => onSelect?.(c.code)}
								onKeyDown={(e) => {
									if (onSelect && (e.key === "Enter" || e.key === " ")) {
										e.preventDefault();
										onSelect(c.code);
									}
								}}
								role={onSelect ? "button" : undefined}
								tabIndex={onSelect ? 0 : undefined}
								aria-label={onSelect ? cantonName(c.code) : undefined}
							/>
						);
					})}
				</g>
				<g pointerEvents="none">
					{s.lakes.map((l) => (
						<path key={String(l.id)} d={s.path(l) ?? ""} fill="var(--s-surface)" opacity={0.9} />
					))}
				</g>
				{languageBorders && (
					<path
						d={s.path(s.languageBorders) ?? ""}
						fill="none"
						stroke="var(--s-ink)"
						strokeWidth={3}
						strokeDasharray="2 6"
						strokeLinecap="round"
						pointerEvents="none"
					/>
				)}
				{selected && (
					<path
						d={s.path(s.cantons.find((c) => c.code === selected) as Feature<Geometry>) ?? ""}
						fill="none"
						stroke="var(--s-ink)"
						strokeWidth={4}
						strokeLinejoin="round"
						pointerEvents="none"
					/>
				)}
				{labels && (
					<g pointerEvents="none" className="font-mono" fontSize={15} fontWeight={700}>
						{s.cantons.map((c) => {
							const [x, y] = s.path.centroid(c);
							return (
								<text key={c.code} x={x} y={y + 5} textAnchor="middle" fill="var(--s-ink)" opacity={0.75}>
									{c.code}
								</text>
							);
						})}
					</g>
				)}
				{links.map((l) => (
					<motion.line
						key={`${l.from.join()}-${l.to.join()}`}
						x1={l.from[0]}
						y1={l.from[1]}
						x2={l.to[0]}
						y2={l.to[1]}
						stroke={TONES[l.tone]}
						strokeWidth={l.width ?? 4}
						strokeDasharray="10 8"
						strokeLinecap="round"
						initial={{ pathLength: 0 }}
						animate={{ pathLength: 1 }}
						transition={{ duration: 0.8 }}
						pointerEvents="none"
					/>
				))}
				{pins.map((p, i) => (
					<motion.g
						key={p.id}
						initial={{ y: -60, opacity: 0 }}
						animate={{ y: 0, opacity: 1 }}
						transition={{ type: "spring", stiffness: 300, damping: 16, delay: i * 0.12 }}
						pointerEvents="none"
					>
						<circle cx={p.at[0]} cy={p.at[1]} r={p.size ?? 14} fill={TONES[p.tone]} stroke="var(--s-bg)" strokeWidth={4} />
					</motion.g>
				))}
			</svg>
			{/* Labels live outside the SVG so they keep a readable size however small the map is drawn. */}
			{pins.map(
				(p, i) =>
					p.label && (
						<motion.div
							key={p.id}
							className="pointer-events-none absolute"
							style={{ left: `${(p.at[0] / WIDTH) * 100}%`, top: `${(p.at[1] / HEIGHT) * 100}%` }}
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							transition={{ delay: i * 0.12 + 0.3 }}
						>
							<span
								className={cx(
									"chip absolute left-0 max-w-none whitespace-nowrap bg-raised text-sm screen:text-lg",
									p.labelAt === "below" ? "top-0 -translate-x-1/2 translate-y-[0.9em]" : "bottom-0 -translate-x-1/2 -translate-y-[0.9em]",
								)}
							>
								{p.label}
							</span>
						</motion.div>
					),
			)}
			{hover && tooltip && (
				<div
					className="card pointer-events-none absolute z-10 min-w-36 px-3 py-2 text-sm"
					style={{ left: hover.x + 14, top: hover.y + 14, transform: hover.x > 600 ? "translateX(-110%)" : undefined }}
				>
					{tooltip(hover.code)}
				</div>
			)}
		</div>
	);
}
