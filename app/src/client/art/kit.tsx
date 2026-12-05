import type { CSSProperties, ReactNode } from "react";
import type { StyleSpec } from "../styles/styles";

export type Tone = "accent" | "sun" | "pop" | "bot" | "good" | "raised";

const TONE: Record<Tone, string> = {
	accent: "var(--s-accent)",
	sun: "var(--s-sun)",
	pop: "var(--s-pop)",
	bot: "var(--s-bot)",
	good: "var(--s-good)",
	raised: "var(--s-raised)",
};

/** How one style draws a shape: outlined and filled, outlined only, or flat. */
interface Look {
	mode: "ink" | "glow" | "flat";
	width: number;
	cap: "round" | "square" | "butt";
	join: "round" | "miter";
	radius: number;
	/** Circles become octagons on a pixel grid. */
	octagon: boolean;
}

const LOOKS: Record<StyleSpec["avatar"], Look> = {
	doodle: { mode: "ink", width: 3.5, cap: "round", join: "round", radius: 9, octagon: false },
	geometric: { mode: "ink", width: 2.5, cap: "butt", join: "miter", radius: 0, octagon: false },
	outline: { mode: "glow", width: 3, cap: "round", join: "round", radius: 6, octagon: false },
	pixel: { mode: "ink", width: 4, cap: "square", join: "miter", radius: 0, octagon: true },
	soft: { mode: "flat", width: 3, cap: "round", join: "round", radius: 16, octagon: false },
};

const INK = "var(--s-ink)";

/** Drawing primitives bound to one style. Scenes are written against this and never name a style. */
export interface Kit {
	rect(x: number, y: number, w: number, h: number, tone: Tone): ReactNode;
	disc(cx: number, cy: number, r: number, tone: Tone): ReactNode;
	path(d: string, tone: Tone): ReactNode;
	line(d: string, opts?: { dash?: boolean; faint?: boolean; tone?: Tone }): ReactNode;
	ring(cx: number, cy: number, r: number): ReactNode;
	g(transform: string, children: ReactNode): ReactNode;
	style: CSSProperties;
	crisp: boolean;
}

export function makeKit(avatar: StyleSpec["avatar"]): Kit {
	const look = LOOKS[avatar];
	let n = 0;
	const key = () => n++;

	const paint = (tone: Tone) => {
		const base = { vectorEffect: "non-scaling-stroke" as const, strokeLinejoin: look.join, strokeLinecap: look.cap };
		if (look.mode === "ink") return { ...base, fill: TONE[tone], stroke: INK, strokeWidth: look.width };
		if (look.mode === "glow") {
			const c = tone === "raised" ? INK : TONE[tone];
			return { ...base, fill: `color-mix(in srgb, ${c} 16%, transparent)`, stroke: c, strokeWidth: look.width };
		}
		return { ...base, fill: TONE[tone], stroke: "none" };
	};

	const stroke = (faint?: boolean, tone?: Tone) => ({
		vectorEffect: "non-scaling-stroke" as const,
		fill: "none",
		stroke: tone ? TONE[tone] : INK,
		strokeWidth: look.width,
		strokeLinecap: look.cap,
		strokeLinejoin: look.join,
		opacity: faint ? 0.45 : 1,
	});

	const octagon = (cx: number, cy: number, r: number) => {
		const k = r * 0.41;
		return `M${cx - k} ${cy - r}h${2 * k}l${r - k} ${r - k}v${2 * k}l${k - r} ${r - k}h${-2 * k}l${k - r} ${k - r}v${-2 * k}z`;
	};

	return {
		rect: (x, y, w, h, tone) => {
			const rx = Math.min(look.radius, w / 2, h / 2);
			return <rect key={key()} x={x} y={y} width={w} height={h} rx={rx} {...paint(tone)} />;
		},
		disc: (cx, cy, r, tone) =>
			look.octagon ? (
				<path key={key()} d={octagon(cx, cy, r)} {...paint(tone)} />
			) : (
				<circle key={key()} cx={cx} cy={cy} r={r} {...paint(tone)} />
			),
		path: (d, tone) => <path key={key()} d={d} {...paint(tone)} />,
		line: (d, opts) => <path key={key()} d={d} {...stroke(opts?.faint, opts?.tone)} strokeDasharray={opts?.dash ? "2 7" : undefined} />,
		ring: (cx, cy, r) => (
			<path
				key={key()}
				d={look.octagon ? octagon(cx, cy, r) : `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`}
				{...stroke(true)}
				strokeDasharray="5 6"
			/>
		),
		g: (transform, children) => (
			<g key={key()} transform={transform}>
				{children}
			</g>
		),
		style: look.mode === "glow" ? { filter: "drop-shadow(0 0 5px color-mix(in srgb, var(--s-accent) 60%, transparent))" } : {},
		crisp: look.octagon,
	};
}
