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
	text(
		x: number,
		y: number,
		label: string,
		size: number,
		opts?: { anchor?: "start" | "middle" | "end"; width?: number; tone?: Tone },
	): ReactNode;
	/** The full-bleed background of a scene: the game's tone, tinted into the page, with this style's texture. */
	stage(tone: Tone, w: number, h: number): ReactNode;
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
		opacity: faint ? 0.7 : 1,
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
		text: (x, y, label, size, opts) => (
			<text
				key={key()}
				x={x}
				y={y}
				fontSize={size}
				textAnchor={opts?.anchor ?? "middle"}
				textLength={opts?.width}
				lengthAdjust={opts?.width ? "spacingAndGlyphs" : undefined}
				fill={opts?.tone ? TONE[opts.tone] : INK}
				fontFamily="var(--s-font-display)"
				fontWeight={700}
				style={{ textTransform: "none", letterSpacing: "normal" }}
			>
				{label}
			</text>
		),
		stage: (tone, w, h) => {
			const dots = (step: number) => {
				let d = "";
				for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) d += `M${x} ${y}h.01`;
				return d;
			};
			const grid = (step: number) => {
				let d = "";
				for (let x = step; x < w; x += step) d += `M${x} 0V${h}`;
				for (let y = step; y < h; y += step) d += `M0 ${y}H${w}`;
				return d;
			};
			const ink = { fill: "none", stroke: INK, vectorEffect: "non-scaling-stroke" as const };
			return (
				<g key={key()}>
					<rect width={w} height={h} fill={`color-mix(in oklab, ${TONE[tone]} 34%, var(--s-bg))`} />
					{look.mode === "ink" && look.cap === "round" && (
						<path d={dots(16)} {...ink} strokeWidth={3} strokeLinecap="round" opacity={0.16} />
					)}
					{look.octagon && <path d={dots(16)} {...ink} strokeWidth={4} strokeLinecap="square" opacity={0.2} />}
					{look.mode === "ink" && look.cap === "butt" && <path d={grid(40)} {...ink} strokeWidth={1} opacity={0.2} />}
					{look.mode === "glow" && <path d={grid(25)} {...ink} stroke={TONE[tone]} strokeWidth={1} opacity={0.22} />}
					{look.mode === "flat" && <circle cx={w * 0.82} cy={h * 0.3} r={h * 0.26} fill="var(--s-raised)" opacity={0.45} />}
				</g>
			);
		},
		g: (transform, children) => (
			<g key={key()} transform={transform}>
				{children}
			</g>
		),
		style: look.mode === "glow" ? { filter: "drop-shadow(0 0 5px color-mix(in srgb, var(--s-accent) 60%, transparent))" } : {},
		crisp: look.octagon,
	};
}
