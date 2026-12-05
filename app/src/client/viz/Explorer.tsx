import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { EvidencePage, EvidenceQuery, Scope } from "../../shared/api";
import { CANTONS } from "../../shared/cantons";
import { OUTCOMES } from "../../shared/evidence";
import { GAME_IDS, GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { useCantonName, useFormat, useLocale, useT } from "../i18n";
import { Button, cx, ScrollX } from "../ui/core";
import { Icon } from "../ui/icons";
import { knowledge } from "./charts";

const PAGE = 20;

async function fetchPage(q: EvidenceQuery): Promise<EvidencePage> {
	const params = new URLSearchParams();
	for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") params.set(k, String(v));
	const res = await fetch(`/api/evidence?${params}`);
	if (!res.ok) throw new Error(await res.text());
	return res.json() as Promise<EvidencePage>;
}

function Select({
	label,
	value,
	onChange,
	options,
}: {
	label: string;
	value: string;
	onChange: (v: string) => void;
	options: { value: string; label: string }[];
}) {
	const t = useT();
	return (
		<label className="flex flex-col gap-1">
			<span className="label">{label}</span>
			<select className="field py-2 text-sm" value={value} onChange={(e) => onChange(e.target.value)}>
				<option value="">{t.atlas.filterAll}</option>
				{options.map((o) => (
					<option key={o.value} value={o.value}>
						{o.label}
					</option>
				))}
			</select>
		</label>
	);
}

/** Browse every round in the open dataset, with filters and a download. */
export function Explorer({ scope }: { scope: Scope }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const [q, setQ] = useState<EvidenceQuery>({ offset: 0 });
	useEffect(() => setQ((old) => ({ ...old, offset: 0, source: scope === "play" ? "play" : undefined })), [scope]);
	const page = useQuery({ queryKey: ["evidence", q], queryFn: () => fetchPage(q), placeholderData: keepPreviousData });
	const set = (patch: Partial<EvidenceQuery>) => setQ((old) => ({ ...old, ...patch, offset: 0 }));
	const total = page.data?.total ?? 0;
	const offset = q.offset ?? 0;

	return (
		<div className="space-y-4">
			<p className="text-muted text-sm">{t.atlas.explorerHelp}</p>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<Select
					label={t.atlas.column.game}
					value={q.game ?? ""}
					onChange={(game) => set({ game })}
					options={GAME_IDS.map((id) => ({ value: id, label: pick(GAMES[id].name, locale) }))}
				/>
				<Select
					label={t.atlas.column.canton}
					value={q.canton ?? ""}
					onChange={(canton) => set({ canton })}
					options={CANTONS.map((c) => ({ value: c.code, label: cantonName(c.code) })).sort((a, b) =>
						a.label.localeCompare(b.label, locale),
					)}
				/>
				<Select
					label={t.atlas.column.language}
					value={q.language ?? ""}
					onChange={(language) => set({ language })}
					options={["gsw", "de", "fr", "it", "rm", "en"].map((l) => ({ value: l, label: t.language[l] ?? l }))}
				/>
				<Select
					label={t.atlas.column.outcome}
					value={q.outcome ?? ""}
					onChange={(outcome) => set({ outcome })}
					options={OUTCOMES.map((o) => ({ value: o, label: t.outcome[o] ?? o }))}
				/>
			</div>

			<ScrollX label={t.atlas.explorer}>
				<table className={cx("w-full min-w-[44rem] text-left text-sm", page.isFetching && "opacity-60")}>
					<thead>
						<tr className="label">
							<th className="py-2 pr-3">{t.atlas.column.outcome}</th>
							<th className="py-2 pr-3">{t.atlas.column.game}</th>
							<th className="py-2 pr-3">{t.atlas.column.canton}</th>
							<th className="py-2 pr-3">{t.atlas.column.prompt}</th>
							<th className="py-2 pr-3">{t.party.apertus}</th>
							<th className="py-2">{t.atlas.column.when}</th>
						</tr>
					</thead>
					<tbody>
						{page.data?.rows.map((r) => (
							<tr key={r.id} className="border-line border-t align-top">
								<td className="py-2 pr-3">
									<span className="inline-block size-3 rounded-full" style={{ background: knowledge(r.score) }} />{" "}
									<span className="text-xs">{t.outcome[r.outcome] ?? r.outcome}</span>
									{r.source === "sim" && <span className="chip ml-1 text-xs">{t.atlas.scope.sim}</span>}
								</td>
								<td className="py-2 pr-3 whitespace-nowrap">{pick(GAMES[r.game].name, locale)}</td>
								<td className="py-2 pr-3 font-mono">{r.canton ?? "-"}</td>
								<td className="max-w-56 py-2 pr-3 text-muted">{r.prompt}</td>
								<td className="max-w-72 py-2 pr-3">{r.modelOutput}</td>
								<td className="py-2 whitespace-nowrap text-muted text-xs">{f.relative(r.createdAt)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</ScrollX>

			<div className="flex flex-wrap items-center gap-3">
				<Button
					variant="plain"
					size="sm"
					disabled={offset === 0}
					onClick={() => setQ((o) => ({ ...o, offset: Math.max(0, offset - PAGE) }))}
				>
					{t.atlas.prev}
				</Button>
				<span className="font-mono text-sm">
					{total === 0 ? 0 : offset + 1}-{Math.min(total, offset + PAGE)} / {total}
				</span>
				<Button variant="plain" size="sm" disabled={offset + PAGE >= total} onClick={() => setQ((o) => ({ ...o, offset: offset + PAGE }))}>
					{t.atlas.next}
				</Button>
				<a href="/api/dataset.json" className="btn btn-pop ml-auto text-sm" download>
					<Icon name="download" className="size-4" /> {t.atlas.download}
				</a>
			</div>
		</div>
	);
}
