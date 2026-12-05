import type { SVGProps } from "react";

/**
 * The Play Apertus robot: a winking screen face, with a party hat when it is the mark of the site.
 * Drawn in the style's own colours, so every style gets its own robot.
 */
export function Robot({
	hat = true,
	weight = 12,
	className,
	...rest
}: {
	hat?: boolean;
	/** Outline width in drawing units; small sizes want a heavier line. */
	weight?: number;
} & SVGProps<SVGSVGElement>) {
	const bold = weight * (4 / 3);
	return (
		<svg
			viewBox={hat ? "42 20 428 436" : "46 166 420 290"}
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
					<path d="M150 190L268 52L322 196Z" fill="var(--s-sun)" />
					<path d="M196 138L292 120M172 164L308 150" stroke="var(--s-pop)" strokeWidth={bold} fill="none" />
					<circle cx="268" cy="52" r="24" fill="var(--s-bad)" />
				</>
			)}
			<rect x="58" y="262" width="48" height="90" rx="22" fill="var(--s-pop)" />
			<rect x="406" y="262" width="48" height="90" rx="22" fill="var(--s-pop)" />
			<rect x="90" y="178" width="332" height="270" rx="86" fill="var(--s-bot)" />
			<rect x="132" y="228" width="248" height="168" rx="62" fill="var(--s-raised)" />
			<circle cx="196" cy="294" r="24" fill="var(--s-ink)" stroke="none" />
			<circle cx="188" cy="286" r="8" fill="var(--s-raised)" stroke="none" />
			<path d="M290 296Q318 270 346 296" fill="none" strokeWidth={bold} />
			<path d="M200 338Q256 410 312 338Z" fill="var(--s-accent)" />
		</svg>
	);
}
