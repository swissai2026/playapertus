import { geoMercator, geoPath } from "d3";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { motion } from "motion/react";
import { type PointerEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { type CantonCode, cantonByBfs } from "../../shared/cantons";
import { useCantonName, useT } from "../i18n";
import { Button, cx } from "../ui/core";
import { Icon } from "../ui/icons";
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

const MAX_ZOOM = 5;
/** Smallest comfortable tap target, in CSS pixels. */
const TAP = 40;
/** Label text size on screen, however far the map is zoomed. */
const LABEL_PX = 11;

/** The visible window of the map: its left and top edge and its width, in map units (the height follows). */
interface View {
	x: number;
	y: number;
	w: number;
}

const FULL: View = { x: 0, y: 0, w: WIDTH };
const viewHeight = (w: number) => (w * HEIGHT) / WIDTH;

function clampView(v: View): View {
	const w = Math.min(WIDTH, Math.max(WIDTH / MAX_ZOOM, v.w));
	return { w, x: Math.min(WIDTH - w, Math.max(0, v.x)), y: Math.min(HEIGHT - viewHeight(w), Math.max(0, v.y)) };
}

function centeredView(cx: number, cy: number, w: number): View {
	return clampView({ w, x: cx - w / 2, y: cy - viewHeight(w) / 2 });
}

/** The tightest window around the points, or the whole map when they are spread out. */
function fitView(points: [number, number][]): View {
	if (points.length === 0) return FULL;
	const xs = points.map((p) => p[0]);
	const ys = points.map((p) => p[1]);
	const pad = 110;
	const w = Math.max(Math.max(...xs) - Math.min(...xs) + pad * 2, ((Math.max(...ys) - Math.min(...ys) + pad * 2) * WIDTH) / HEIGHT);
	if (w > WIDTH * 0.8) return FULL;
	return centeredView((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, w);
}

/** A view that glides to each new goal; dragging and pinching set it instantly. */
function useGlide(initial: View): [View, (goal: View, instant?: boolean) => void] {
	const [goal, setGoal] = useState({ view: initial, instant: true });
	const [view, setView] = useState(initial);
	const current = useRef(initial);
	useEffect(() => {
		const to = goal.view;
		if (goal.instant || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			current.current = to;
			setView(to);
			return;
		}
		const from = current.current;
		const start = performance.now();
		let frame = 0;
		const step = (now: number) => {
			const k = Math.min(1, (now - start) / 220);
			const e = 1 - (1 - k) ** 3;
			current.current = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e };
			setView(current.current);
			if (k < 1) frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	}, [goal]);
	return [view, (next, instant = false) => setGoal({ view: clampView(next), instant })];
}

export interface MapPin {
	id: string;
	at: [number, number];
	label?: string;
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
	/** Lines between two points, e.g. a guess and the truth. An arc bends to its right, so A to B and B to A stay apart. */
	links?: { from: [number, number]; to: [number, number]; tone: MapPin["tone"]; width?: number; arc?: boolean; opacity?: number }[];
	labels?: boolean;
	/** Draw the borders between language regions (by each canton's main official language). */
	languageBorders?: boolean;
	/** Let a phone player zoom, pan and pinch; small cantons zoom in before they can be picked by touch. */
	zoomable?: boolean;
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

/** A straight line, or an arc bowed to the right of its direction by a fifth of its length. */
function linkPath([x1, y1]: [number, number], [x2, y2]: [number, number], arc: boolean): string {
	if (!arc) return `M${x1} ${y1}L${x2} ${y2}`;
	const cx = (x1 + x2) / 2 - (y2 - y1) * 0.2;
	const cy = (y1 + y2) / 2 + (x2 - x1) * 0.2;
	return `M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`;
}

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
/** Rough size of a label chip in CSS pixels, for keeping labels apart. */
const labelBox = (label: string) => ({ w: label.length * 9 + 32, h: 30 });

/**
 * Where each pin's label goes: the biggest pins choose first, each label takes its preferred side or the other
 * one, and a label that would cover one already placed is left out (the pin and its tooltip remain).
 */
function placeLabels(pins: MapPin[], view: { x: number; y: number }, scale: number): Map<string, "above" | "below"> {
	const taken: { x: number; y: number; w: number; h: number }[] = [];
	const result = new Map<string, "above" | "below">();
	const overlaps = (a: (typeof taken)[number]) =>
		taken.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
	for (const p of [...pins].sort((a, b) => (b.size ?? 14) - (a.size ?? 14))) {
		if (!p.label) continue;
		const { w, h } = labelBox(p.label);
		const x = (p.at[0] - view.x) * scale - w / 2;
		const y = (p.at[1] - view.y) * scale;
		const sides: ("above" | "below")[] = p.labelAt === "below" ? ["below", "above"] : ["above", "below"];
		for (const side of sides) {
			const box = { x, y: side === "above" ? y - 12 - h : y + 12, w, h };
			if (overlaps(box)) continue;
			taken.push(box);
			result.set(p.id, side);
			break;
		}
	}
	return result;
}

export function SwissMap({
	fill,
	tooltip,
	onSelect,
	selected,
	pins = [],
	links = [],
	labels = false,
	languageBorders = false,
	zoomable = false,
	className,
	ariaLabel,
}: SwissMapProps) {
	const t = useT();
	const cantonName = useCantonName();
	const s = useMemo(shapes, []);
	const bounds = useMemo(() => new Map(s.cantons.map((c) => [c.code, s.path.bounds(c)])), [s]);
	const [hover, setHover] = useState<{ code: CantonCode; x: number; y: number } | null>(null);

	const [glided, glideTo] = useGlide(zoomable ? fitView([...pins.map((p) => p.at), ...links.flatMap((l) => [l.from, l.to])]) : FULL);
	const view = zoomable ? glided : FULL;
	const zoomed = view.w < WIDTH - 1;
	const rootRef = useRef<HTMLDivElement>(null);
	const [width, setWidth] = useState(320);
	const labelled = pins.some((p) => p.label);
	useEffect(() => {
		const el = rootRef.current;
		if ((!zoomable && !labelled) || !el) return;
		const observer = new ResizeObserver(() => setWidth(el.clientWidth));
		observer.observe(el);
		setWidth(el.clientWidth);
		return () => observer.disconnect();
	}, [zoomable, labelled]);
	/** CSS pixels per map unit. */
	const scale = width / view.w;
	const height = viewHeight(view.w);
	const placed = placeLabels(pins, view, scale);

	const zoomBy = (factor: number, at: [number, number] = [view.x + view.w / 2, view.y + height / 2]) => {
		const w = Math.min(WIDTH, Math.max(WIDTH / MAX_ZOOM, view.w / factor));
		glideTo(centeredView(at[0], at[1], w));
	};

	// One finger pans a zoomed map and two fingers pinch; a gesture never ends in a pick.
	const touches = useRef(new Map<number, { x: number; y: number }>());
	const gesture = useRef({ moved: false, distance: 0, w: 0 });
	const pinchDistance = () => {
		const [a, b] = [...touches.current.values()];
		return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1;
	};
	const down = (e: PointerEvent) => {
		if (!zoomable || e.pointerType === "mouse") return;
		touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
		gesture.current = { moved: false, distance: touches.current.size === 2 ? pinchDistance() : 0, w: view.w };
	};
	const move = (e: PointerEvent) => {
		const last = touches.current.get(e.pointerId);
		if (!last) return;
		const here = { x: e.clientX, y: e.clientY };
		touches.current.set(e.pointerId, here);
		if (touches.current.size === 2) {
			gesture.current.moved = true;
			const [a, b] = [...touches.current.values()];
			if (!a || !b) return;
			const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
			const mid: [number, number] = [
				view.x + (((a.x + b.x) / 2 - box.left) / box.width) * view.w,
				view.y + (((a.y + b.y) / 2 - box.top) / box.height) * height,
			];
			const w = gesture.current.w * (gesture.current.distance / pinchDistance());
			glideTo(centeredView(mid[0], mid[1], w), true);
		} else if (zoomed) {
			const travelled = Math.hypot(here.x - last.x, here.y - last.y);
			if (!gesture.current.moved && travelled < 4) return;
			gesture.current.moved = true;
			glideTo({ ...view, x: view.x - (here.x - last.x) / scale, y: view.y - (here.y - last.y) / scale }, true);
		}
	};
	const up = (e: PointerEvent) => {
		touches.current.delete(e.pointerId);
	};

	/** A touch on a canton too small to hit zooms in on it first; every other touch picks it. */
	const choose = (code: CantonCode) => {
		const [[x0, y0], [x1, y1]] = bounds.get(code) as [[number, number], [number, number]];
		const small = Math.min(x1 - x0, y1 - y0) * scale < TAP;
		if (zoomable && small && view.w > WIDTH / MAX_ZOOM + 1 && window.matchMedia("(pointer: coarse)").matches) {
			zoomBy(2.5, [(x0 + x1) / 2, (y0 + y1) / 2]);
			return;
		}
		onSelect?.(code);
	};

	const inView = (x: number, y: number) => x >= view.x && x <= view.x + view.w && y >= view.y && y <= view.y + height;
	return (
		<div
			ref={rootRef}
			className={cx("relative", className)}
			style={zoomable && zoomed ? { touchAction: "none" } : undefined}
			onPointerDown={down}
			onPointerMove={move}
			onPointerUp={up}
			onPointerCancel={up}
			onClickCapture={(e) => {
				if (gesture.current.moved) {
					e.stopPropagation();
					gesture.current.moved = false;
				}
			}}
		>
			<svg
				viewBox={`${view.x} ${view.y} ${view.w} ${height}`}
				className={cx("h-auto w-full", zoomed ? "overflow-hidden" : "overflow-visible")}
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
								onClick={() => choose(c.code)}
								onFocus={() => {
									if (!zoomable) return;
									const [[x0, y0], [x1, y1]] = bounds.get(c.code) as [[number, number], [number, number]];
									if (!inView((x0 + x1) / 2, (y0 + y1) / 2)) glideTo(centeredView((x0 + x1) / 2, (y0 + y1) / 2, view.w));
								}}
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
				{links.map((l) => (
					<motion.path
						key={`${l.from.join()}-${l.to.join()}`}
						d={linkPath(l.from, l.to, l.arc ?? false)}
						fill="none"
						stroke={TONES[l.tone]}
						strokeWidth={l.width ?? 4}
						strokeOpacity={l.opacity}
						strokeDasharray={l.arc ? undefined : "10 8"}
						strokeLinecap="round"
						initial={{ pathLength: 0 }}
						animate={{ pathLength: 1 }}
						transition={{ duration: 0.8 }}
						pointerEvents="none"
					/>
				))}
				{labels && (
					<g pointerEvents="none" className="font-mono" fontSize={zoomable ? LABEL_PX / scale : 15} fontWeight={700}>
						{s.cantons.map((c) => {
							const [[x0, y0], [x1, y1]] = bounds.get(c.code) as [[number, number], [number, number]];
							// Zoomed out, a label only shows where its canton is wide enough to hold it.
							if (zoomable && ((x1 - x0) * scale < 26 || (y1 - y0) * scale < 15 || !inView((x0 + x1) / 2, (y0 + y1) / 2))) return null;
							const [x, y] = s.path.centroid(c);
							return (
								<text
									key={c.code}
									x={x}
									y={y + (zoomable ? LABEL_PX / scale / 3 : 5)}
									textAnchor="middle"
									fill="var(--s-ink)"
									stroke="var(--s-surface)"
									strokeWidth={zoomable ? 3 / scale : 3}
									strokeOpacity={0.7}
									strokeLinejoin="round"
									paintOrder="stroke"
								>
									{c.code}
								</text>
							);
						})}
					</g>
				)}
				{pins.map((p, i) => (
					<motion.g
						key={p.id}
						initial={{ y: -60, opacity: 0 }}
						animate={{ y: 0, opacity: 1 }}
						transition={{ type: "spring", stiffness: 300, damping: 16, delay: i * 0.12 }}
						pointerEvents="none"
					>
						<circle
							cx={p.at[0]}
							cy={p.at[1]}
							r={zoomable ? Math.max(p.size ?? 14, 7 / scale) : (p.size ?? 14)}
							fill={TONES[p.tone]}
							stroke="var(--s-bg)"
							strokeWidth={4}
						/>
					</motion.g>
				))}
			</svg>
			{/* Labels live outside the SVG so they keep a readable size however small the map is drawn. */}
			{pins.map(
				(p, i) =>
					p.label &&
					placed.has(p.id) &&
					inView(p.at[0], p.at[1]) && (
						<motion.div
							key={p.id}
							className="pointer-events-none absolute"
							style={{ left: `${((p.at[0] - view.x) / view.w) * 100}%`, top: `${((p.at[1] - view.y) / height) * 100}%` }}
							initial={{ opacity: 0 }}
							animate={{ opacity: 1 }}
							transition={{ delay: i * 0.12 + 0.3 }}
						>
							<span
								className={cx(
									"chip absolute left-0 max-w-none whitespace-nowrap bg-raised text-sm screen:text-lg",
									placed.get(p.id) === "below"
										? "top-0 -translate-x-1/2 translate-y-[0.9em]"
										: "bottom-0 -translate-x-1/2 -translate-y-[0.9em]",
								)}
							>
								{p.label}
							</span>
						</motion.div>
					),
			)}
			{zoomable && (
				<div className="absolute right-1 bottom-1 flex gap-1">
					<Button variant="plain" className="size-11 p-0" aria-label={t.common.zoomOut} disabled={!zoomed} onClick={() => zoomBy(1 / 2.5)}>
						<Icon name="minus" />
					</Button>
					<Button
						variant="plain"
						className="size-11 p-0"
						aria-label={t.common.zoomIn}
						disabled={view.w <= WIDTH / MAX_ZOOM + 1}
						onClick={() => zoomBy(2.5)}
					>
						<Icon name="plus" />
					</Button>
				</div>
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
