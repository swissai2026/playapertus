import type { CSSProperties, ReactNode } from "react";
import type { StyleSpec } from "../styles/styles";

export type Tone = "accent" | "sun" | "pop" | "bot" | "good" | "raised" | "ink";

const TONE: Record<Tone, string> = {
	accent: "var(--s-accent)",
	sun: "var(--s-sun)",
	pop: "var(--s-pop)",
	bot: "var(--s-bot)",
	good: "var(--s-good)",
	raised: "var(--s-raised)",
	ink: "var(--s-ink)",
};

/** How one style draws a shape: outlined and filled, or flat. */
interface Look {
	mode: "ink" | "flat";
	width: number;
	cap: "round" | "square" | "butt";
	join: "round" | "miter";
	radius: number;
	/** Circles become octagons on a pixel grid. */
	octagon: boolean;
	/** A shadow cast by the whole drawing, like a paper edge. */
	cast?: string;
}

const LOOKS: Record<StyleSpec["avatar"], Look> = {
	doodle: { mode: "ink", width: 3.5, cap: "round", join: "round", radius: 9, octagon: false },
	geometric: { mode: "ink", width: 2.5, cap: "butt", join: "miter", radius: 0, octagon: false },
	pixel: { mode: "ink", width: 4, cap: "square", join: "miter", radius: 0, octagon: true },
	cutout: {
		mode: "flat",
		width: 3,
		cap: "round",
		join: "round",
		radius: 5,
		octagon: false,
		cast: "drop-shadow(0 2.5px 0 color-mix(in srgb, var(--s-ink) 40%, transparent))",
	},
	bauble: {
		mode: "ink",
		width: 1.75,
		cap: "round",
		join: "round",
		radius: 8,
		octagon: false,
		cast: "drop-shadow(0 3px 3px color-mix(in srgb, var(--s-ink) 22%, transparent))",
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
					{avatar === "doodle" && <path d={dots(16)} {...ink} strokeWidth={3} strokeLinecap="round" opacity={0.16} />}
					{avatar === "pixel" && <path d={dots(16)} {...ink} strokeWidth={4} strokeLinecap="square" opacity={0.2} />}
					{avatar === "geometric" && <path d={grid(40)} {...ink} strokeWidth={1} opacity={0.2} />}
					{avatar === "cutout" && <CutoutStage w={w} h={h} />}
					{avatar === "bauble" && <SnowStage w={w} h={h} />}
				</g>
			);
		},
		g: (transform, children) => (
			<g key={key()} transform={transform}>
				{children}
			</g>
		),
		style: look.cast ? { filter: look.cast } : {},
		crisp: look.octagon,
	};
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

/** A winter evening: a light snowfall over the scene, framed by a gold hairline like the cards. */
function SnowStage({ w, h }: { w: number; h: number }) {
	const flakes: string[] = [];
	for (let i = 0; i < Math.round((w * h) / 1400); i++) {
		const x = (i * 97 + ((i * i * 13) % 41)) % w;
		const y = (i * 53 + ((i * i * 7) % 67)) % h;
		const r = 1 + (i % 3) * 0.6;
		flakes.push(`M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`);
	}
	return (
		<g>
			<path d={flakes.join("")} fill="#fff" opacity={0.6} />
			<rect x="8" y="8" width={w - 16} height={h - 16} rx="14" fill="none" stroke="var(--s-sun)" strokeWidth="1.25" opacity={0.8} />
		</g>
	);
}
