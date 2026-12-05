import {
	forceCenter,
	forceCollide,
	forceLink,
	forceManyBody,
	forceSimulation,
	type SimulationLinkDatum,
	type SimulationNodeDatum,
} from "d3";
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import { diverging } from "./charts";

export interface GraphNode {
	id: string;
	label: string;
	kind: "topic" | "canton" | "reason";
	n: number;
	/** How well Apertus did, for topic and canton nodes. */
	score?: number;
}

export interface GraphLink {
	source: string;
	target: string;
	n: number;
}

interface SimNode extends GraphNode, SimulationNodeDatum {}

const WIDTH = 760;
const HEIGHT = 520;

/**
 * A mind map of what players found: knowledge areas in the middle, linked
 * to the cantons where they were tested and to the reasons Apertus failed.
 */
export function KnowledgeGraph({
	nodes,
	links,
	tooltip,
}: {
	nodes: GraphNode[];
	links: GraphLink[];
	tooltip: (n: GraphNode) => ReactNode;
}) {
	const [focus, setFocus] = useState<string | null>(null);
	const layout = useMemo(() => {
		const simNodes: SimNode[] = nodes.map((n) => ({ ...n }));
		const simLinks: SimulationLinkDatum<SimNode>[] = links.map((l) => ({ ...l }));
		const maxN = Math.max(1, ...nodes.map((n) => n.n));
		const radius = (n: GraphNode) =>
			n.kind === "topic"
				? 14 + 26 * Math.sqrt(n.n / maxN)
				: n.kind === "reason"
					? 10 + 12 * Math.sqrt(n.n / maxN)
					: 7 + 8 * Math.sqrt(n.n / maxN);
		const sim = forceSimulation(simNodes)
			.force(
				"link",
				forceLink<SimNode, SimulationLinkDatum<SimNode>>(simLinks)
					.id((d) => d.id)
					.distance(70)
					.strength(0.25),
			)
			.force("charge", forceManyBody().strength(-160))
			.force("center", forceCenter(WIDTH / 2, HEIGHT / 2))
			.force(
				"collide",
				forceCollide<SimNode>().radius((d) => radius(d) + 4),
			)
			.stop();
		for (let i = 0; i < 300; i++) sim.tick();
		const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
		for (const n of simNodes) {
			n.x = clamp(n.x ?? 0, 30, WIDTH - 30);
			n.y = clamp(n.y ?? 0, 30, HEIGHT - 30);
		}
		const byId = new Map(simNodes.map((n) => [n.id, n]));
		const maxLink = Math.max(1, ...links.map((l) => l.n));
		return {
			nodes: simNodes.map((n) => ({ ...n, r: radius(n) })),
			links: links.map((l) => ({ ...l, a: byId.get(l.source), b: byId.get(l.target), w: 1 + 4 * (l.n / maxLink) })),
		};
	}, [nodes, links]);

	const neighbours = useMemo(() => {
		if (!focus) return null;
		const set = new Set([focus]);
		for (const l of links) {
			if (l.source === focus) set.add(l.target);
			if (l.target === focus) set.add(l.source);
		}
		return set;
	}, [focus, links]);

	const focused = layout.nodes.find((n) => n.id === focus);

	return (
		<div className="relative">
			<svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="h-auto w-full" role="img" aria-label="knowledge graph">
				<g>
					{layout.links.map((l) =>
						l.a && l.b ? (
							<line
								key={`${l.source}-${l.target}`}
								x1={l.a.x}
								y1={l.a.y}
								x2={l.b.x}
								y2={l.b.y}
								stroke="var(--s-ink)"
								strokeWidth={l.w}
								opacity={neighbours ? (neighbours.has(l.source) && neighbours.has(l.target) ? 0.55 : 0.04) : 0.14}
							/>
						) : null,
					)}
				</g>
				{layout.nodes.map((n, i) => {
					const dim = neighbours && !neighbours.has(n.id);
					const fill = n.kind === "reason" ? "var(--s-sun)" : n.score !== undefined ? diverging(n.score) : "var(--s-raised)";
					return (
						<motion.g
							key={n.id}
							initial={{ opacity: 0, scale: 0 }}
							whileInView={{ opacity: dim ? 0.2 : 1, scale: 1 }}
							animate={{ opacity: dim ? 0.2 : 1 }}
							viewport={{ once: true }}
							transition={{ delay: i * 0.01, type: "spring", stiffness: 300, damping: 20 }}
							style={{ transformOrigin: `${n.x}px ${n.y}px` }}
							onPointerEnter={() => setFocus(n.id)}
							onPointerLeave={() => setFocus(null)}
							className="cursor-pointer"
						>
							<circle cx={n.x} cy={n.y} r={n.r} fill={fill} stroke="var(--s-ink)" strokeWidth={n.kind === "topic" ? 2.5 : 1.5} />
							{n.kind !== "canton" || n.r > 11 ? (
								<text
									x={n.x}
									y={(n.y ?? 0) + (n.kind === "topic" ? n.r + 15 : 4)}
									textAnchor="middle"
									fontSize={n.kind === "topic" ? 14 : 10}
									fontWeight={n.kind === "canton" ? 700 : 600}
									fill="var(--s-ink)"
									className={n.kind === "canton" ? "font-mono" : ""}
									pointerEvents="none"
								>
									{n.label}
								</text>
							) : null}
						</motion.g>
					);
				})}
			</svg>
			{focused && <div className="card pointer-events-none absolute top-2 left-2 px-3 py-2 text-sm">{tooltip(focused)}</div>}
		</div>
	);
}
