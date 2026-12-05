import { useMutation, useQuery } from "@tanstack/react-query";
import { getRouteApi, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { GameIcon } from "../games/icons";
import { useCantonName, useFormat, useLocale, useT } from "../i18n";
import { api } from "../lib/api";
import { Avatar } from "../ui/Avatar";
import { Button, Card, Chip, Spinner } from "../ui/core";
import { Shell } from "../ui/Shell";
import { StatTile } from "../viz/charts";
import { StoryCard } from "../viz/EvidenceStory";

const route = getRouteApi("/u/$handle");

/** A credited contributor's public page: what they found out about Apertus. */
export default function ProfilePage() {
	const handle = route.useParams({ select: (p) => p.handle.toLowerCase() });
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	const locale = useLocale();
	const profile = useQuery({ queryKey: ["profile", handle], queryFn: () => api.profile(handle), retry: false });
	const report = useMutation({ mutationFn: () => api.report(handle) });
	const navigate = useNavigate();
	const current = profile.data?.handle;
	// An old handle still leads to its owner, under the name they use now.
	useEffect(() => {
		if (current && current !== handle) void navigate({ to: "/u/$handle", params: { handle: current }, replace: true });
	}, [current, handle, navigate]);
	return (
		<Shell>
			{profile.isPending && (
				<div className="grid place-items-center py-20 text-accent-ink">
					<Spinner />
				</div>
			)}
			{profile.isError && (
				<Card className="mx-auto max-w-xl p-8 text-center">
					<h1 className="text-3xl">@{handle}</h1>
					<p className="mt-2 text-muted">{t.publicProfile.notFound}</p>
					<Link to="/" className="btn btn-primary mt-6">
						{t.notFound.home}
					</Link>
				</Card>
			)}
			{profile.data && (
				<div className="space-y-6">
					<header className="flex items-center gap-4">
						<Avatar id={profile.data.handle} name={profile.data.handle} size={72} />
						<div className="min-w-0">
							<h1 className="break-all text-4xl sm:text-5xl">@{profile.data.handle}</h1>
							<p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
								{profile.data.canton && <Chip>{cantonName(profile.data.canton)}</Chip>}
								{t.publicProfile.since(f.date(profile.data.since))}
							</p>
						</div>
					</header>
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
						<StatTile label={t.me.rounds} value={profile.data.rounds} />
						<StatTile
							label={t.me.accuracy}
							value={profile.data.votes ? f.percent(profile.data.rate) : "-"}
							sub={t.leaders.votes(profile.data.votes)}
						/>
						{profile.data.byGame.map((g) => (
							<StatTile
								key={g.game}
								label={pick(GAMES[g.game].name, locale)}
								value={
									<span className="flex items-center gap-2">
										<GameIcon game={g.game} className="size-8" /> {g.n}
									</span>
								}
							/>
						))}
					</div>
					{profile.data.recent.length > 0 && (
						<section>
							<h2 className="mb-4 text-2xl">{t.publicProfile.recent}</h2>
							<div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
								{profile.data.recent.map((s, i) => (
									<StoryCard key={s.id} story={s} delay={i * 0.03} />
								))}
							</div>
						</section>
					)}
					<footer className="flex justify-center pt-4">
						{report.isSuccess ? (
							<p className="text-muted text-sm" role="status">
								{t.publicProfile.reported}
							</p>
						) : (
							<Button variant="ghost" size="sm" disabled={report.isPending} onClick={() => report.mutate()}>
								{t.publicProfile.report}
							</Button>
						)}
					</footer>
				</div>
			)}
		</Shell>
	);
}
