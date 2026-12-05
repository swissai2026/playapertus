import type { FindingsData } from "../../shared/api";
import type { CantonCode } from "../../shared/cantons";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { useCantonName, useFormat, useLocale, useT } from "../i18n";
import { ChartCard, ScaleLegend, seq } from "./charts";
import { cantonCentroid, type MapPin, SwissMap } from "./SwissMap";

const FILL = "--s-accent";

/**
 * Where Are You From?, aggregated: where speakers really come from (fill)
 * and where Apertus placed them (lines into the cantons it named).
 */
export function Placements({ placements }: { placements: FindingsData["placements"] }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	if (placements.length === 0) return null;

	const from = new Map<CantonCode, number>();
	const named = new Map<CantonCode, number>();
	let total = 0;
	let right = 0;
	for (const p of placements) {
		from.set(p.from, (from.get(p.from) ?? 0) + p.n);
		named.set(p.to, (named.get(p.to) ?? 0) + p.n);
		total += p.n;
		if (p.from === p.to) right += p.n;
	}
	const most = Math.max(...from.values());
	const heaviest = Math.max(...placements.map((p) => p.n));
	const misses = placements.filter((p) => p.from !== p.to);
	const [favourite, favouriteN] = [...named].sort((a, b) => b[1] - a[1])[0] as [CantonCode, number];

	const pins: MapPin[] = [...named].map(([code, n]) => ({
		id: code,
		at: cantonCentroid(code),
		tone: "bot",
		size: 8 + 10 * Math.sqrt(n / total),
		label: `×${n}`,
	}));
	const links = misses.map((p) => ({
		from: cantonCentroid(p.from),
		to: cantonCentroid(p.to),
		tone: "bot" as const,
		width: 2 + 5 * (p.n / heaviest),
	}));

	return (
		<ChartCard
			eyebrow={t.findings.placements.title}
			title={t.findings.placements.finding(cantonName(favourite), favouriteN, total)}
			help={t.findings.placements.help(pick(GAMES.wherefrom.name, locale))}
		>
			<p className="mb-4 text-lg">{t.findings.placements.summary(from.size, named.size, f.percent(right / total))}</p>
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
				<div>
					<SwissMap
						ariaLabel={t.findings.placements.title}
						fill={(code) => {
							const n = from.get(code);
							return n ? seq(n / most, FILL) : null;
						}}
						tooltip={(code) => t.findings.placements.tooltip(cantonName(code), from.get(code) ?? 0, named.get(code) ?? 0)}
						pins={pins}
						links={links}
						languageBorders
					/>
					<ScaleLegend stops={[seq(0, FILL), seq(1, FILL)]} left={t.findings.placements.fewer} right={t.findings.placements.more} />
					<p className="mt-2 flex items-center gap-2 text-muted text-xs">
						<span className="inline-block size-3 rounded-full bg-bot" aria-hidden />
						{t.findings.placements.guess}
					</p>
					<p className="mt-1 flex items-center gap-2 text-muted text-xs">
						<svg className="h-3 w-6 shrink-0" viewBox="0 0 24 12" aria-hidden>
							<line x1="2" y1="6" x2="22" y2="6" stroke="var(--s-ink)" strokeWidth="3" strokeDasharray="2 6" strokeLinecap="round" />
						</svg>
						{t.findings.placements.border}
					</p>
				</div>
				<div>
					<div className="label mb-2">{t.findings.placements.misses}</div>
					<ol className="space-y-1.5">
						{misses.slice(0, 5).map((p) => (
							<li key={`${p.from}-${p.to}`} className="flex items-baseline gap-2">
								<span className="min-w-0 flex-1">
									{cantonName(p.from)} <span className="text-muted">→</span> {cantonName(p.to)}
								</span>
								<span className="font-mono text-muted text-sm tabular-nums">×{p.n}</span>
							</li>
						))}
					</ol>
				</div>
			</div>
		</ChartCard>
	);
}
