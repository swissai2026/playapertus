import type { SVGProps } from "react";

/**
 * The Play Apertus robot: a winking screen face, with a party hat when it is the mark of the site.
 * Drawn in the style's own colours, so every style gets its own robot. Shapes are kept big and few
 * so the silhouette, the wink and the smile still read at icon size.
 */
export function Robot({
	hat = true,
	weight = 12,
	className,
	...rest
}: {
	hat?: boolean;
	/** Outline width in drawing units; small sizes want a heavier line. Light lines add an eye glint. */
	weight?: number;
} & SVGProps<SVGSVGElement>) {
	const bold = weight * 1.5;
	const pad = weight / 2 + 2;
	const top = hat ? 20 : 178;
	return (
		<svg
			viewBox={`${58 - pad} ${top - pad} ${396 + 2 * pad} ${448 - top + 2 * pad}`}
			className={className}
			aria-hidden
			stroke="var(--s-ink)"
			strokeWidth={weight}
			strokeLinejoin="round"
			strokeLinecap="round"
			{...rest}
		>
			{hat && (
				<>
					<path d="M150 190L268 52L322 196Z" fill="var(--s-sun)" stroke="none" />
					<path d="M176 160L202 129L297 128L307 157Z" fill="var(--s-pop)" stroke="none" />
					<path d="M150 190L268 52L322 196Z" fill="none" />
					<circle cx="268" cy="50" r="30" fill="var(--s-bad)" />
				</>
			)}
			<rect x="58" y="258" width="52" height="100" rx="24" fill="var(--s-pop)" />
			<rect x="402" y="258" width="52" height="100" rx="24" fill="var(--s-pop)" />
			<rect x="90" y="178" width="332" height="270" rx="86" fill="var(--s-bot)" />
			<rect x="128" y="224" width="256" height="176" rx="64" fill="var(--s-raised)" />
			<circle cx="198" cy="284" r="30" fill="var(--s-ink)" stroke="none" />
			{weight < 18 && <circle cx="188" cy="274" r="9" fill="var(--s-raised)" stroke="none" />}
			<path d="M284 292Q316 256 348 292" fill="none" strokeWidth={bold} />
			<path d="M194 336Q256 414 318 336Z" fill="var(--s-accent)" />
		</svg>
	);
}
