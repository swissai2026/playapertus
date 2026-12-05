import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { MeData } from "../../shared/api";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { Art } from "../art/scenes";
import { GameIcon } from "../games/icons";
import { useCantonName, useFormat, useLocale, useT } from "../i18n";
import { api } from "../lib/api";
import { renewSession, usePlayerId } from "../lib/identity";
import { resetProfile, updateSettings, useSettings } from "../lib/settings";
import { Account } from "../ui/Account";
import { Avatar } from "../ui/Avatar";
import { Button, Card, Chip, DOT, Spinner, Toggle } from "../ui/core";
import { CountUp, Sheet, Toast, useFlash } from "../ui/feedback";
import { Icon } from "../ui/icons";
import { Shell } from "../ui/Shell";
import { ChartCard, KNOWLEDGE_STOPS, knowledge, ScaleLegend, StatTile, TimeBars } from "../viz/charts";
import { OutcomeChip, StoryBody } from "../viz/EvidenceStory";
import { SwissMap } from "../viz/SwissMap";

export default function MePage() {
	const t = useT();
	// Keyed by player: signing in or out shows the new identity at once, never a cached one.
	const player = usePlayerId();
	const me = useQuery({ queryKey: ["me", player], queryFn: api.me, retry: false, enabled: player !== null });
	return (
		<Shell>
			{me.isPending && (
				<div className="grid place-items-center py-20 text-accent-ink">
					<Spinner />
				</div>
			)}
			{(me.isError || me.data === null) && <Empty />}
			{me.data && (me.data.totals.rounds === 0 ? <Empty /> : <MeBody data={me.data} />)}
			{!me.isPending && (
				<div className="mt-6">
					<Account profile={me.data?.profile ?? null} fresh={me.data?.totals.rounds === 0 || !me.data} />
				</div>
			)}
			{me.data && <DataControls />}
			{!me.isPending && !me.data && <h1 className="sr-only">{t.me.title}</h1>}
		</Shell>
	);
}

function Empty() {
	const t = useT();
	return (
		<Card className="mx-auto max-w-xl space-y-4 p-8 text-center">
			<Art scene="idle" className="mx-auto w-full max-w-sm" />
			<h1 className="text-4xl">{t.me.empty}</h1>
			<p className="text-muted">{t.me.emptyHelp}</p>
			<Link to="/" className="btn btn-primary text-lg">
				{t.home.create}
			</Link>
		</Card>
	);
}

const ANSWER_PREVIEW = 5;

function MeBody({ data }: { data: MeData }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const { profile, totals } = data;
	const [allAnswers, setAllAnswers] = useState(false);
	const cantons = new Map(data.cantons.map((c) => [c.canton, c]));
	return (
		<div className="space-y-6">
			<header className="flex items-center gap-4">
				<Avatar id={profile.id} name={profile.name} size={72} />
				<div className="min-w-0">
					<h1 className="truncate text-4xl sm:text-5xl">{profile.name}</h1>
					<p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
						{profile.canton && <Chip>{cantonName(profile.canton)}</Chip>}
						{t.me.since(f.date(profile.createdAt))}
					</p>
				</div>
			</header>

			<p className="max-w-3xl text-lg sm:text-xl">{t.me.proud(totals.rounds, cantons.size)}</p>

			<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
				<StatTile label={t.me.rounds} value={<CountUp value={totals.rounds} />} />
				<StatTile label={t.me.points} value={<CountUp value={totals.points} />} />
				<StatTile label={t.me.rank} value={`#${data.rank.better + 1}`} sub={t.me.rankOf(data.rank.total)} />
				<StatTile
					label={t.me.accuracy}
					value={totals.judged ? f.percent(totals.correct / totals.judged) : "-"}
					sub={totals.judged ? `${totals.correct}/${totals.judged}` : undefined}
				/>
			</div>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<ChartCard title={t.me.timeline} help={t.me.timelineHelp}>
					<TimeBars
						unit="day"
						data={data.byDay.map((d) => ({ t: d.t, n: d.n, score: 1 }))}
						color={() => "var(--s-accent)"}
						format={(v) => f.date(v)}
						tooltip={(d) => (
							<>
								<div className="label">{f.date(d.t)}</div>
								<div className="font-mono">
									{d.n} {t.me.rounds}
								</div>
							</>
						)}
					/>
				</ChartCard>
				<ChartCard title={t.me.cantons} help={t.me.cantonsHelp}>
					{cantons.size === 0 ? (
						<p className="text-muted">{t.me.noCantons(pick(GAMES.telephone.name, locale))}</p>
					) : (
						<>
							<SwissMap
								ariaLabel={t.me.cantons}
								fill={(code) => {
									const c = cantons.get(code);
									return c ? knowledge(c.score) : null;
								}}
								tooltip={(code) => {
									const c = cantons.get(code);
									return (
										<>
											<div className="font-bold">{cantonName(code)}</div>
											{c && (
												<div className="text-muted">
													{c.n} {t.findings.rounds}
													{DOT}
													{t.findings.knowsShare(f.percent(c.score))}
												</div>
											)}
										</>
									);
								}}
							/>
							<ScaleLegend stops={KNOWLEDGE_STOPS} left={t.findings.slipsEnd} right={t.findings.knowsEnd} />
						</>
					)}
				</ChartCard>
			</div>

			<ChartCard title={t.me.byGame}>
				<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
					{data.byGame.map((g) => (
						<li key={g.game} className="flex items-center gap-3 rounded-card bg-raised p-3">
							<GameIcon game={g.game} className="size-10 shrink-0" />
							<span className="min-w-0 flex-1">
								<span className="block truncate font-semibold">{pick(GAMES[g.game].name, locale)}</span>
								<span className="text-muted text-sm">
									{g.n} {t.me.rounds}
								</span>
							</span>
							<span className="shrink-0 text-right">
								<span className="display block text-2xl tabular-nums">{g.points}</span>
								<span className="text-muted text-xs">{t.me.points}</span>
							</span>
						</li>
					))}
				</ul>
			</ChartCard>

			<section>
				<h2 className="mb-4 text-2xl">{t.me.recent}</h2>
				<div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
					{data.recent.map((r, i) => (
						<Card key={r.id} tiltKey={r.id} delay={i * 0.03} className="mb-4 break-inside-avoid p-4">
							<div className="mb-3 space-y-2">
								<div className="flex items-center gap-2">
									<GameIcon game={r.game} className="size-7 shrink-0" />
									<span className="min-w-0 flex-1 truncate font-semibold">{pick(GAMES[r.game].name, locale)}</span>
									{r.points > 0 && <span className="display shrink-0 text-xl">+{r.points}</span>}
								</div>
								<div className="flex flex-wrap items-center gap-2 text-xs">
									{r.roles.map((role) => (
										<Chip key={role}>{t.me.role[role] ?? role}</Chip>
									))}
									<OutcomeChip outcome={r.outcome} />
									{r.correct === 1 && (
										<Chip tone="good">
											<Icon name="check" className="size-3.5" aria-hidden />
											{t.me.youRight}
										</Chip>
									)}
								</div>
							</div>
							<StoryBody story={r} />
							<p className="mt-2 text-muted text-xs">{f.relative(r.createdAt)}</p>
						</Card>
					))}
				</div>
			</section>

			{data.answers.length > 0 && (
				<ChartCard title={t.me.answers} help={t.me.answersHelp}>
					<ul className="divide-y divide-line/30">
						{(allAnswers ? data.answers : data.answers.slice(0, ANSWER_PREVIEW)).map((a) => (
							<li key={a.id} className="flex items-start gap-3 py-3">
								<GameIcon game={a.game} className="size-8 shrink-0" />
								<span className="min-w-0 flex-1">
									<span className="block text-muted text-sm">{a.prompt}</span>
									<span className="block">“{a.text}”</span>
								</span>
								<span className="shrink-0 text-muted text-xs">{t.me.votes(a.votes)}</span>
							</li>
						))}
					</ul>
					{!allAnswers && data.answers.length > ANSWER_PREVIEW && (
						<div className="mt-3 flex justify-center">
							<Button variant="plain" onClick={() => setAllAnswers(true)}>
								{t.common.showAll(data.answers.length)}
							</Button>
						</div>
					)}
				</ChartCard>
			)}
		</div>
	);
}

/** Export, forget answers, delete everything: consent goes both ways. */
function DataControls() {
	const t = useT();
	const share = useSettings((s) => s.share);
	const queries = useQueryClient();
	const [confirm, setConfirm] = useState(false);
	const [toast, setToast] = useFlash();
	const download = useMutation({
		mutationFn: api.exportMe,
		onSuccess: (data) => {
			const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
			const a = document.createElement("a");
			a.href = url;
			a.download = "apertus-party-me.json";
			a.click();
			URL.revokeObjectURL(url);
		},
	});
	const forget = useMutation({
		mutationFn: api.forgetAnswers,
		onSuccess: () => {
			setToast(t.me.forgotten);
			queries.invalidateQueries({ queryKey: ["me"] });
		},
	});
	const remove = useMutation({
		mutationFn: api.deleteMe,
		onSuccess: () => {
			setConfirm(false);
			resetProfile();
			void renewSession();
			setToast(t.me.deleted);
			queries.removeQueries({ queryKey: ["me"] });
		},
	});
	return (
		<ChartCard title={t.me.data} help={t.me.dataHelp} className="mt-6">
			<div className="mb-5">
				<Toggle checked={share} onChange={(on) => updateSettings({ share: on })} label={t.profile.share} help={t.profile.shareHelp} />
			</div>
			<div className="flex flex-wrap gap-3">
				<Button variant="plain" onClick={() => download.mutate()} disabled={download.isPending}>
					<Icon name="download" className="size-4" /> {t.me.export}
				</Button>
				<Button variant="plain" onClick={() => forget.mutate()} disabled={forget.isPending}>
					{t.me.forgetAnswers}
				</Button>
				<Button variant="ghost" className="text-bad" onClick={() => setConfirm(true)}>
					<Icon name="trash" className="size-4" /> {t.me.deleteAccount}
				</Button>
			</div>
			<Sheet open={confirm} onClose={() => setConfirm(false)} title={t.me.deleteAccount}>
				<div className="space-y-4">
					<p className="text-muted">{t.me.deleteConfirm}</p>
					<div className="flex flex-wrap gap-3">
						<Button variant="plain" onClick={() => setConfirm(false)}>
							{t.common.cancel}
						</Button>
						<Button className="bg-bad text-on-bad" onClick={() => remove.mutate()} disabled={remove.isPending}>
							{t.me.deleteAccount}
						</Button>
					</div>
				</div>
			</Sheet>
			<Toast message={toast} />
		</ChartCard>
	);
}
