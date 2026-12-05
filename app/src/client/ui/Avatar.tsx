import { motion } from "motion/react";
import { createContext, memo, type ReactNode, useContext, useMemo } from "react";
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
