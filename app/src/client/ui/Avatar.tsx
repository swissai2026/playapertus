import { motion } from "motion/react";
import { createContext, memo, type ReactNode, useContext, useMemo } from "react";
import { BLEND } from "../art/kit";
import { useStyle } from "../styles/StyleProvider";
import { cx } from "./core";

/** Deterministic pseudo-random numbers from a string seed. */
function seeded(seed: string) {
	let h = 2166136261;
	for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
	return () => {
		h = Math.imul(h ^ (h >>> 15), 2246822507);
		h = Math.imul(h ^ (h >>> 13), 3266489909);
		h ^= h >>> 16;
		return (h >>> 0) / 4294967296;
	};
}

const HUES = [8, 28, 45, 140, 170, 200, 225, 260, 290, 330];

/** Colours handed out within a room, so two players at the same table never share one. */
const RoomHues = createContext<ReadonlyMap<string, number> | null>(null);

/** Gives the listed players distinct colours, in join order, for every avatar below. */
export function AvatarHues({ ids, children }: { ids: string[]; children: ReactNode }) {
	const key = ids.join(",");
	// biome-ignore lint/correctness/useExhaustiveDependencies: the joined key stands for the list
	const hues = useMemo(() => {
		const taken = new Set<number>();
		const map = new Map<string, number>();
		for (const id of ids) {
			const own = HUES[Math.floor(seeded(id)() * HUES.length)] as number;
			const free = HUES.filter((h) => !taken.has(h));
			// A player keeps their own colour when it is still free, else the free colour nearest to it.
			const hue = taken.has(own) && free.length ? (free.sort((a, b) => Math.abs(a - own) - Math.abs(b - own))[0] as number) : own;
			taken.add(hue);
			map.set(id, hue);
		}
		return map;
	}, [key]);
	return <RoomHues.Provider value={hues}>{children}</RoomHues.Provider>;
}

export interface AvatarProps {
	id: string;
	name: string;
	size?: number;
	bot?: boolean;
	dim?: boolean;
	className?: string;
}

/**
 * A face generated from the player id. Every site style draws it its own
 * way, but the same player keeps the same colour and features.
 */
/** Skips rendering while its props stay equal: rosters redraw on every room update. */
export const Avatar = memo(function Avatar({ id, name, size = 48, bot = false, dim = false, className }: AvatarProps) {
	const spec = useStyle();
	const r = seeded(id);
	const ownHue = HUES[Math.floor(r() * HUES.length)] as number;
	const hue = useContext(RoomHues)?.get(id) ?? ownHue;
	const eyes = Math.floor(r() * 4);
	const mouth = Math.floor(r() * 4);
	const shape = Math.floor(r() * 3);
	const initial = (name.trim()[0] ?? "?").toUpperCase();
	const fill = bot ? "var(--s-bot)" : `oklch(0.78 0.15 ${hue})`;
	const deep = bot ? "var(--s-ink)" : `oklch(0.42 0.14 ${hue})`;

	let body: React.ReactNode;
	switch (spec.avatar) {
		case "geometric":
			body = (
				<>
					<rect width="48" height="48" fill={bot ? "var(--s-bot)" : "var(--s-ink)"} />
					{shape === 0 && <circle cx="24" cy="24" r="14" fill="var(--s-accent)" />}
					{shape === 1 && <rect x="12" y="12" width="24" height="24" fill="var(--s-bg)" />}
					{shape === 2 && <path d="M24 9 L39 37 L9 37 Z" fill="var(--s-accent)" />}
					<text
						x="24"
						y="30"
						textAnchor="middle"
						fontSize="16"
						fontWeight="800"
						fill={shape === 1 ? "var(--s-ink)" : "var(--s-bg)"}
						fontFamily="var(--s-font-display)"
					>
						{bot ? "AI" : initial}
					</text>
				</>
			);
			break;
		case "pixel": {
			const cells: React.ReactNode[] = [];
			for (let y = 0; y < 6; y++) {
				for (let x = 0; x < 3; x++) {
					if (r() > 0.5) {
						for (const xx of [x, 5 - x])
							cells.push(
								<rect key={`${xx}-${y}`} x={6 + xx * 6} y={6 + y * 6} width="6" height="6" fill={bot ? "var(--s-bot)" : "var(--s-ink)"} />,
							);
					}
				}
			}
			body = (
				<>
					<rect width="48" height="48" fill="var(--s-bg)" stroke={bot ? "var(--s-bot)" : "var(--s-ink)"} strokeWidth="3" />
					{cells}
				</>
			);
			break;
		}
		case "outline":
			body = (
				<>
					<circle
						cx="24"
						cy="24"
						r="20"
						fill="none"
						stroke={bot ? "var(--s-bot)" : `oklch(var(--s-glow-l, 0.8) 0.2 ${hue})`}
						strokeWidth="2.5"
					/>
					<Face eyes={eyes} mouth={mouth} color={bot ? "var(--s-bot)" : `oklch(calc(var(--s-glow-l, 0.8) + 0.05) 0.18 ${hue})`} />
				</>
			);
			break;
		case "soft":
			body = (
				<>
					<defs>
						<radialGradient id={`g-${id}`} cx="30%" cy="25%">
							<stop offset="0%" stopColor="white" stopOpacity="0.9" />
							<stop offset="100%" stopColor={fill} />
						</radialGradient>
					</defs>
					<circle cx="24" cy="24" r="22" fill={`url(#g-${id})`} />
					<Face eyes={eyes} mouth={mouth} color={deep} />
				</>
			);
			break;
		case "halftone": {
			body = (
				<>
					<defs>
						<pattern id={`ht-${id}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
							<circle cx="2.5" cy="2.5" r="1.4" fill="var(--s-ink)" />
						</pattern>
						<clipPath id={`hc-${id}`}>
							<circle cx="24" cy="21" r="14" />
						</clipPath>
					</defs>
					<rect x="2" y="2" width="44" height="44" fill="var(--s-surface)" stroke="var(--s-ink)" strokeWidth="3" />
					<circle cx="24" cy="21" r="14" fill={fill} stroke="var(--s-ink)" strokeWidth="2.5" />
					<rect x="24" y="7" width="14" height="28" fill={`url(#ht-${id})`} clipPath={`url(#hc-${id})`} opacity="0.5" />
					<Face eyes={eyes} mouth={mouth} color="var(--s-ink)" />
					<rect x="2" y="35" width="44" height="11" fill={bot ? "var(--s-bot)" : "var(--s-accent)"} stroke="var(--s-ink)" strokeWidth="3" />
					<text
						x="24"
						y="44"
						textAnchor="middle"
						fontSize="10"
						fontWeight="900"
						fill={bot ? "var(--s-on-bot)" : "var(--s-on-accent)"}
						fontFamily="var(--s-font-display)"
						style={{ textTransform: "uppercase" }}
					>
						{bot ? "AI" : initial}
					</text>
				</>
			);
			break;
		}
		case "cutout": {
			const bumps = [10, 7, 14][shape] as number;
			const zig = shape === 2;
			const edge = scallops(24, 24, 21, bumps, zig);
			body = (
				<>
					<path d={edge} transform="translate(2.5 2.5)" fill={fill} />
					<path d={edge} fill={bot ? "var(--s-bot)" : "var(--s-ink)"} />
					<Face eyes={eyes} mouth={mouth} color="var(--s-surface)" />
					{bot && <path d="M24 3 V-3" stroke="var(--s-ink)" strokeWidth="2.5" strokeLinecap="round" />}
				</>
			);
			break;
		}
		case "smiley": {
			const bright = bot ? "var(--s-bot)" : `oklch(0.9 0.19 ${hue})`;
			body = (
				<>
					<circle cx="24" cy="24" r="21" fill={bright} stroke="var(--s-ink)" strokeWidth="3.5" />
					<ellipse cx="15" cy="14" rx="5" ry="3" fill="#fff" opacity="0.55" transform="rotate(-30 15 14)" />
					{eyes === 0 && (
						<g fill="var(--s-ink)">
							<rect x="8" y="16" width="14" height="9" rx="4.5" />
							<rect x="26" y="16" width="14" height="9" rx="4.5" />
							<rect x="21" y="18" width="6" height="3" />
						</g>
					)}
					{eyes === 1 && (
						<g fill="var(--s-ink)">
							<path d="M16 14l2 4.5 4.5.5-3.4 3 1 4.5-4.1-2.4-4.1 2.4 1-4.5-3.4-3 4.5-.5z" />
							<path d="M33 14l2 4.5 4.5.5-3.4 3 1 4.5-4.1-2.4-4.1 2.4 1-4.5-3.4-3 4.5-.5z" />
						</g>
					)}
					{eyes === 2 && (
						<g fill="none" stroke="var(--s-ink)" strokeWidth="3.2" strokeLinecap="round">
							<path d="M11 22q4-8 8 0" />
							<path d="M29 22q4-8 8 0" />
						</g>
					)}
					{eyes === 3 && (
						<g fill="var(--s-ink)" stroke="var(--s-ink)" strokeWidth="3.2" strokeLinecap="round">
							<circle cx="16" cy="20" r="3.2" stroke="none" />
							<path d="M29 20h8" />
						</g>
					)}
					<path d="M11 29q13 14 26 0z" fill="var(--s-ink)" strokeLinejoin="round" stroke="var(--s-ink)" strokeWidth="2" />
					{mouth % 2 === 0 && <path d="M19 35q5 6 10 0q-5-3-10 0z" fill="oklch(0.7 0.2 10)" />}
				</>
			);
			break;
		}
		case "pictogram": {
			const tile = bot ? "var(--s-bot)" : `oklch(0.46 0.14 ${hue})`;
			body = (
				<>
					<rect x="1" y="1" width="46" height="46" rx="7" fill={tile} />
					{eyes === 2 && <rect x="11" y="24" width="7" height="14" rx="2" fill="#fff" opacity="0.7" />}
					{bot ? (
						<>
							<rect x="17" y="9" width="14" height="12" rx="2" fill="#fff" />
							<path d="M24 9V5" stroke="#fff" strokeWidth="2.5" />
							<circle cx="24" cy="4.5" r="2" fill="#fff" />
						</>
					) : (
						<circle cx="24" cy="15" r="7" fill="#fff" />
					)}
					<path d="M11 42v-5a13 13 0 0 1 26 0v5z" fill="#fff" />
					{eyes === 1 && !bot && <path d="M16.5 13a7.5 7.5 0 0 1 15 0z M24 11h10v3H24z" fill="#ffcc00" stroke={tile} strokeWidth="1.5" />}
					{eyes === 3 && !bot && <path d="M22 28l2 7 2-7z" fill={tile} />}
					<rect x="31" y="1" width="16" height="15" rx="4" fill="#ffcc00" />
					<text x="39" y="13" textAnchor="middle" fontSize="12" fontWeight="900" fill="#1a1a1a" fontFamily="var(--s-font-mono)">
						{bot ? "AI" : initial}
					</text>
				</>
			);
			break;
		}
		case "riso": {
			const pairs = [
				["var(--s-accent)", "var(--s-sun)"],
				["color-mix(in srgb, var(--s-pop) 55%, transparent)", "var(--s-sun)"],
				["color-mix(in srgb, var(--s-bot) 55%, transparent)", "var(--s-sun)"],
				["var(--s-sun)", "var(--s-accent)"],
			] as const;
			const [a, b] = bot
				? (["color-mix(in srgb, var(--s-pop) 60%, transparent)", "color-mix(in srgb, var(--s-pop) 60%, transparent)"] as const)
				: (pairs[Math.floor(hue / 90) % 4] as readonly [string, string]);
			const blobs = [
				<circle key="c" cx="24" cy="24" r="19" />,
				<rect key="r" x="5" y="5" width="38" height="38" rx="14" />,
				<path key="p" d="M24 4C38 4 44 14 43 26C42 38 33 44 22 43C10 42 4 33 5 22C6 11 13 4 24 4z" />,
			];
			body = (
				<>
					<g fill={a} style={{ mixBlendMode: BLEND }} transform="translate(-2.5 -1.5)">
						{blobs[shape]}
					</g>
					<g fill={b} style={{ mixBlendMode: BLEND }} transform="translate(2.5 2)">
						{blobs[shape]}
					</g>
					<g transform="translate(1.4 1.4)" opacity="0.8">
						<Face eyes={eyes} mouth={mouth} color="var(--s-accent)" />
					</g>
					<Face eyes={eyes} mouth={mouth} color="var(--s-ink)" />
				</>
			);
			break;
		}
		default: {
			const blobs = [
				"M24 3 C37 3 45 12 45 24 C45 37 36 45 24 45 C11 45 3 36 3 24 C3 11 12 3 24 3Z",
				"M22 2 C35 1 46 10 45 25 C44 39 34 46 22 45 C9 44 2 35 3 22 C4 10 11 3 22 2Z",
				"M25 3 C39 5 46 14 44 27 C42 40 31 46 20 44 C8 42 2 32 4 20 C6 9 14 2 25 3Z",
			];
			body = (
				<>
					<path d={blobs[shape]} fill={fill} stroke="var(--s-ink)" strokeWidth="3" />
					<Face eyes={eyes} mouth={mouth} color="var(--s-ink)" />
					{bot && <path d="M24 3 V-3 M24 -4 a2 2 0 1 0 0.1 0" stroke="var(--s-ink)" strokeWidth="2.5" fill="var(--s-accent)" />}
				</>
			);
		}
	}

	return (
		<motion.svg
			viewBox="-2 -6 52 56"
			// rem, so avatars grow with the big screen's larger root size.
			style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}
			role="img"
			aria-label={name}
			className={cx("shrink-0 overflow-visible", dim && "opacity-40 grayscale", className)}
			whileHover={{ rotate: spec.motion.tilt ? -8 : 0, scale: 1.06 }}
			transition={spec.motion.snap}
		>
			{body}
		</motion.svg>
	);
});

/** A closed outline of `bumps` round scallops or sharp teeth around a circle, as a paper-cut edge. */
function scallops(cx: number, cy: number, r: number, bumps: number, teeth: boolean): string {
	const point = (i: number, out: number) => {
		const a = (i / bumps) * Math.PI * 2 - Math.PI / 2;
		return `${(cx + Math.cos(a) * out).toFixed(2)} ${(cy + Math.sin(a) * out).toFixed(2)}`;
	};
	const chord = 2 * r * Math.sin(Math.PI / bumps);
	let d = `M${point(0, r)}`;
	for (let i = 1; i <= bumps; i++) {
		if (teeth) {
			const mid = ((i - 0.5) / bumps) * Math.PI * 2 - Math.PI / 2;
			d += `L${(cx + Math.cos(mid) * (r + 3.5)).toFixed(2)} ${(cy + Math.sin(mid) * (r + 3.5)).toFixed(2)}L${point(i % bumps, r)}`;
		} else d += `A${(chord * 0.58).toFixed(2)} ${(chord * 0.58).toFixed(2)} 0 0 1 ${point(i % bumps, r)}`;
	}
	return `${d}z`;
}

function Face({ eyes, mouth, color }: { eyes: number; mouth: number; color: string }) {
	const eye = [
		<g key="dots">
			<circle cx="17" cy="21" r="3" fill={color} />
			<circle cx="31" cy="21" r="3" fill={color} />
		</g>,
		<g key="lines" stroke={color} strokeWidth="3" strokeLinecap="round">
			<path d="M14 21 h6" />
			<path d="M28 21 h6" />
		</g>,
		<g key="happy" stroke={color} strokeWidth="3" fill="none" strokeLinecap="round">
			<path d="M14 22 q3 -5 6 0" />
			<path d="M28 22 q3 -5 6 0" />
		</g>,
		<g key="wink">
			<circle cx="17" cy="21" r="3" fill={color} />
			<path d="M28 21 h6" stroke={color} strokeWidth="3" strokeLinecap="round" />
		</g>,
	][eyes];
	const mouths = ["M17 31 q7 7 14 0", "M18 32 h12", "M19 30 q5 5 10 0 q-5 3 -10 0", "M20 31 a4 3 0 1 0 8 0 a4 3 0 1 0 -8 0"];
	return (
		<>
			{eye}
			<path d={mouths[mouth]} stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" />
		</>
	);
}
