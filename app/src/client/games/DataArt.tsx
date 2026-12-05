import { useEffect, useRef } from "react";
import { cx } from "../ui/core";

/** Width the painting is sampled at; the canvas draws at twice that for sharp dots on large screens. */
const WIDTH = 520;
const DENSITY = 2;
const NODES = 3200;
/** The night-blue ground of the museum wall, the same in every style. */
const GROUND = "#0d0f17";

interface Node {
	x: number;
	y: number;
	rgb: [number, number, number];
}

/** A small seeded PRNG, so every screen in the room grows the same network from the same painting. */
function seeded(text: string): () => number {
	let a = [...text].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Data art from a painting: sampled pixels become nodes, and nearby nodes of a
 * similar colour are linked. The network starts as a few large dots and grows
 * denser and finer from `start` (a local timestamp) over `ms`, so the picture
 * slowly emerges, in step with the round's clock.
 */
export function DataArt({
	src,
	start,
	ms,
	label,
	className,
}: {
	src: string;
	start: number;
	ms: number;
	label: string;
	className?: string;
}) {
	const ref = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		let frame = 0;
		let stopped = false;
		const image = new Image();
		image.onload = () => {
			const canvas = ref.current;
			if (!canvas || stopped) return;
			const height = Math.round((WIDTH * image.height) / image.width);
			canvas.width = WIDTH * DENSITY;
			canvas.height = height * DENSITY;
			const ctx = canvas.getContext("2d");
			const source = document.createElement("canvas");
			source.width = WIDTH;
			source.height = height;
			const from = source.getContext("2d", { willReadFrequently: true });
			if (!ctx || !from) return;
			from.drawImage(image, 0, 0, WIDTH, height);
			const pixels = from.getImageData(0, 0, WIDTH, height).data;
			ctx.scale(DENSITY, DENSITY);
			ctx.fillStyle = GROUND;
			ctx.fillRect(0, 0, WIDTH, height);
			const random = seeded(src);
			const nodes: Node[] = [];
			const grow = () => {
				const progress = Math.min(1, Math.max(0, (Date.now() - start) / ms));
				const target = Math.round(60 + (NODES - 60) * progress ** 1.4);
				while (nodes.length < target) {
					const x = random() * WIDTH;
					const y = random() * height;
					const i = (Math.floor(y) * WIDTH + Math.floor(x)) * 4;
					const node: Node = { x, y, rgb: [pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0] };
					const size = Math.max(2, 11 * (1 - nodes.length / NODES) ** 2.2);
					const [r, g, b] = node.rgb;
					let links = 0;
					for (let j = nodes.length - 1; j >= 0 && links < 3; j--) {
						const other = nodes[j] as Node;
						const near = Math.hypot(other.x - x, other.y - y) < 18 + size * 5;
						if (!near || Math.hypot(other.rgb[0] - r, other.rgb[1] - g, other.rgb[2] - b) > 55) continue;
						links++;
						ctx.strokeStyle = `rgba(${r},${g},${b},0.45)`;
						ctx.lineWidth = Math.max(0.6, size / 5);
						ctx.beginPath();
						ctx.moveTo(x, y);
						ctx.quadraticCurveTo((x + other.x) / 2 + (y - other.y) * 0.25, (y + other.y) / 2 + (other.x - x) * 0.25, other.x, other.y);
						ctx.stroke();
					}
					ctx.fillStyle = `rgba(${r},${g},${b},0.92)`;
					ctx.beginPath();
					ctx.arc(x, y, size, 0, Math.PI * 2);
					ctx.fill();
					nodes.push(node);
				}
				if (progress < 1) frame = requestAnimationFrame(grow);
			};
			grow();
		};
		image.src = src;
		return () => {
			stopped = true;
			cancelAnimationFrame(frame);
		};
	}, [src, start, ms]);
	return (
		<canvas
			ref={ref}
			role="img"
			aria-label={label}
			className={cx("mx-auto block h-auto w-auto max-w-full rounded-card", className)}
			style={{ background: GROUND }}
		/>
	);
}
