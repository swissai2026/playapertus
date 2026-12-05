import type { CSSProperties, ReactNode } from "react";
import type { StyleSpec } from "../styles/styles";

/** How inks overlap in the riso style: set by the theme, since ink darkens white paper and lightens black. */
export const BLEND = "var(--s-blend)" as CSSProperties["mixBlendMode"];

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
	/** Overlapping shapes mix like layers of transparent ink. */
	blend?: boolean;
	/** A shadow cast by the whole drawing: a paper edge, or a second ink printed slightly off. */
	cast?: string;
}

const LOOKS: Record<StyleSpec["avatar"], Look> = {
	doodle: { mode: "ink", width: 3.5, cap: "round", join: "round", radius: 9, octagon: false },
	geometric: { mode: "ink", width: 2.5, cap: "butt", join: "miter", radius: 0, octagon: false },
	outline: { mode: "glow", width: 3, cap: "round", join: "round", radius: 6, octagon: false },
	pixel: { mode: "ink", width: 4, cap: "square", join: "miter", radius: 0, octagon: true },
	soft: { mode: "flat", width: 3, cap: "round", join: "round", radius: 16, octagon: false },
	halftone: { mode: "ink", width: 4, cap: "butt", join: "miter", radius: 0, octagon: false, cast: "drop-shadow(4px 4px 0 var(--s-ink))" },
	cutout: {
		mode: "flat",
		width: 3,
		cap: "round",
		join: "round",
		radius: 5,
		octagon: false,
		cast: "drop-shadow(0 2.5px 0 color-mix(in srgb, var(--s-ink) 40%, transparent))",
	},
	smiley: {
		mode: "ink",
		width: 5,
		cap: "round",
		join: "round",
		radius: 18,
		octagon: false,
		cast: "drop-shadow(0 6px 0 color-mix(in srgb, var(--s-ink) 25%, transparent))",
	},
	pictogram: { mode: "flat", width: 4, cap: "butt", join: "miter", radius: 4, octagon: false },
	riso: {
		mode: "flat",
		width: 3,
		cap: "round",
		join: "round",
		radius: 8,
		octagon: false,
		blend: true,
		cast: "drop-shadow(3px 2px 0 color-mix(in srgb, var(--s-pop) 55%, transparent))",
	},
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
		return { ...base, fill: TONE[tone], stroke: "none", style: look.blend ? { mixBlendMode: BLEND } : undefined };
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
					{avatar === "doodle" && <path d={dots(16)} {...ink} strokeWidth={3} strokeLinecap="round" opacity={0.16} />}
					{avatar === "pixel" && <path d={dots(16)} {...ink} strokeWidth={4} strokeLinecap="square" opacity={0.2} />}
					{avatar === "geometric" && <path d={grid(40)} {...ink} strokeWidth={1} opacity={0.2} />}
					{avatar === "outline" && <path d={grid(25)} {...ink} stroke={TONE[tone]} strokeWidth={1} opacity={0.22} />}
					{avatar === "soft" && <circle cx={w * 0.82} cy={h * 0.3} r={h * 0.26} fill="var(--s-raised)" opacity={0.45} />}
					{avatar === "halftone" && <HalftoneStage w={w} h={h} />}
					{avatar === "cutout" && <CutoutStage w={w} h={h} />}
					{avatar === "smiley" && <RayStage w={w} h={h} />}
					{avatar === "pictogram" && <BoardStage w={w} h={h} />}
					{avatar === "riso" && <RisoStage w={w} h={h} />}
				</g>
			);
		},
		g: (transform, children) => (
			<g key={key()} transform={transform}>
				{children}
			</g>
		),
		style:
			look.mode === "glow"
				? { filter: "drop-shadow(0 0 5px color-mix(in srgb, var(--s-accent) 60%, transparent))" }
				: look.cast
					? { filter: look.cast }
					: {},
		crisp: look.octagon,
	};
}

/** Newsprint: a field of dots that swell toward the lower right corner, like a photo reproduced in a tabloid. */
function HalftoneStage({ w, h }: { w: number; h: number }) {
	const step = 14;
	const dots: ReactNode[] = [];
	for (let y = step / 2; y < h; y += step) {
		for (let x = step / 2; x < w; x += step) {
			const t = (x / w + y / h) / 2;
			dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={0.6 + t * 4.2} />);
		}
	}
	return (
		<g fill="var(--s-ink)" opacity={0.14}>
			{dots}
		</g>
	);
}

/** Cut paper: a deckled frame, and a row of pines cut from the same sheet along the bottom. */
function CutoutStage({ w, h }: { w: number; h: number }) {
	const pines: string[] = [];
	for (let x = 12; x < w; x += 34) {
		const s = 14 + ((x * 7) % 11);
		pines.push(`M${x - s * 0.6} ${h}L${x} ${h - s * 2.1}L${x + s * 0.6} ${h}z`);
	}
	return (
		<g>
			<path d={pines.join("")} fill="var(--s-ink)" opacity={0.2} />
			<rect
				x="9"
				y="9"
				width={w - 18}
				height={h - 18}
				rx="10"
				fill="none"
				stroke="var(--s-ink)"
				strokeWidth="1.5"
				strokeDasharray="6 5"
				opacity={0.35}
			/>
		</g>
	);
}

/** A burst of rays from the middle, the way a festival poster lights up its headliner. */
function RayStage({ w, h }: { w: number; h: number }) {
	const cx = w / 2;
	const cy = h * 0.62;
	const rays: string[] = [];
	const n = 18;
	const far = Math.hypot(w, h);
	for (let i = 0; i < n; i += 2) {
		const a0 = (i / n) * Math.PI * 2;
		const a1 = ((i + 1) / n) * Math.PI * 2;
		rays.push(`M${cx} ${cy}L${cx + Math.cos(a0) * far} ${cy + Math.sin(a0) * far}L${cx + Math.cos(a1) * far} ${cy + Math.sin(a1) * far}z`);
	}
	return <path d={rays.join("")} fill="var(--s-raised)" opacity={0.35} />;
}

/** A timetable page: ruled rows, and the platform edge in yellow and black along the bottom. */
function BoardStage({ w, h }: { w: number; h: number }) {
	let rows = "";
	for (let y = 28; y < h - 16; y += 28) rows += `M0 ${y}H${w}`;
	return (
		<g>
			<path d={rows} stroke="var(--s-ink)" strokeWidth="1" opacity={0.14} vectorEffect="non-scaling-stroke" />
			<rect y={h - 14} width={w} height="14" fill="var(--s-sun)" />
			<rect y={h - 14} width={w} height="3" fill="var(--s-ink)" />
		</g>
	);
}

/** Risograph paper: grain from the drum, and a patch of the second ink's screen. */
function RisoStage({ w, h }: { w: number; h: number }) {
	return (
		<g>
			<defs>
				<filter id="riso-grain" x="0" y="0" width="100%" height="100%">
					<feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
					<feColorMatrix values="0 0 0 0 0.1  0 0 0 0 0.15  0 0 0 0 0.4  0 0 0 0.22 0" />
				</filter>
			</defs>
			<circle cx={w * 0.84} cy={h * 0.28} r={h * 0.3} fill="var(--s-accent)" opacity={0.28} style={{ mixBlendMode: BLEND }} />
			<circle cx={w * 0.78} cy={h * 0.34} r={h * 0.3} fill="var(--s-pop)" opacity={0.22} style={{ mixBlendMode: BLEND }} />
			<rect width={w} height={h} filter="url(#riso-grain)" />
		</g>
	);
}
