import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { EvidenceStory } from "../../shared/api";
import { APERTUS_WON, type Outcome } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { GameIcon } from "../games/icons";
import { useCantonName, useLocale, useT } from "../i18n";
import { Card, Chip, cx, DOT } from "../ui/core";
import { Icon } from "../ui/icons";

/** One round told the way its game sees it: a fake answer, a guessed canton, a translation chain... */
export function StoryBody({ story }: { story: EvidenceStory }) {
	const cantonName = useCantonName();
	const t = useT();
	switch (story.game) {
		case "bluff":
			return (
				<div className="space-y-2">
					<p className="display text-2xl" lang={story.language}>
						{story.prompt}
					</p>
					<Line label={t.story.thought} tone={toneOf(story)}>
						{story.modelOutput}
					</Line>
					{APERTUS_WON[story.outcome] === false && <Line label={t.story.really}>{story.detail.meaning}</Line>}
				</div>
			);
		case "wherefrom": {
			const { guess, km } = story.detail;
			return (
				<div className="space-y-2">
					<Quote>{story.prompt}</Quote>
					<Line label={t.story.guessed} tone={toneOf(story)}>
						{cantonName(guess)}
						{km > 0 && (
							<span className="text-muted">
								{DOT}
								{t.games.wherefrom.distance(km)}
							</span>
						)}
					</Line>
					{story.canton && <Line label={t.story.from}>{cantonName(story.canton)}</Line>}
				</div>
			);
		}
		case "cliche": {
			const groups = story.detail.groups.slice(0, 4);
			const [before, after] = story.prompt.split("___");
			return (
				<div className="space-y-2">
					<p className="text-lg leading-snug">
						{before}
						<mark className="rounded bg-bot px-1.5 font-bold text-on-bot">{story.modelOutput || "…"}</mark>
						{after}
					</p>
					{groups.length > 0 && (
						<Line label={t.story.players} tone={toneOf(story)}>
							{groups.map((g, i) => (
								<span key={g.text}>
									{i > 0 && <span className="text-muted">{DOT}</span>}
									<span className={cx(g.predicted && "font-bold")}>
										{g.predicted && <Icon name="check" className="mr-0.5 inline size-3 align-[-1px]" aria-label={t.story.predicted} />}
										{g.text}
									</span>
									{g.n > 1 && <span className="text-muted"> ×{g.n}</span>}
								</span>
							))}
						</Line>
					)}
				</div>
			);
		}
		case "painter":
			return (
				<div className="space-y-2">
					<p className="font-mono text-muted text-xs">{story.prompt}</p>
					<Line label={t.story.guessed} tone={toneOf(story)}>
						{story.modelOutput}
					</Line>
					<Line label={t.story.painting}>{story.detail.title}</Line>
				</div>
			);
		case "tour":
			return (
				<div className="space-y-2">
					<p className="display text-2xl">{story.prompt}</p>
					<Line label={story.detail.trap ? t.story.trap : t.story.said} tone={story.detail.trap ? undefined : toneOf(story)}>
						{story.modelOutput}
					</Line>
					<Line label={t.story.really}>{story.detail.reference}</Line>
				</div>
			);
		case "telephone": {
			const { route } = story.detail;
			return (
				<div className="space-y-2">
					<p className="text-muted">{story.prompt}</p>
					{route.length > 0 && (
						<p className="font-mono text-muted text-xs uppercase">{route.map((l) => (l === "other" ? "?" : l)).join(" → ")}</p>
					)}
					<Quote>{story.modelOutput}</Quote>
				</div>
			);
		}
		default:
			return (
				<div className="space-y-2">
					<p className="text-muted text-sm">{story.prompt}</p>
					<Quote>{story.modelOutput}</Quote>
					{APERTUS_WON[story.outcome] === false && story.reason && story.reason !== "none" && (
						<Line label={t.story.gaveAway}>{t.reason[story.reason]}</Line>
					)}
				</div>
			);
	}
}

function Quote({ children }: { children: string }) {
	return <p className="display text-xl leading-snug">“{children}”</p>;
}

function toneOf(story: EvidenceStory): "good" | "bad" | undefined {
	const won = APERTUS_WON[story.outcome];
	return won === null ? undefined : won ? "good" : "bad";
}

function Line({ label, tone, children }: { label: string; tone?: "good" | "bad"; children: ReactNode }) {
	return (
		<p className="flex flex-wrap items-baseline gap-x-2 text-sm">
			<span className={cx("label shrink-0", tone === "bad" && "text-bad", tone === "good" && "text-good")}>
				{tone && <Icon name={tone === "good" ? "check" : "close"} className="mr-1 inline size-3.5 align-[-2px]" />}
				{label}
			</span>
			<span className="min-w-0">{children}</span>
		</p>
	);
}

/** How the round went for Apertus, in the game's own terms. */
export function OutcomeChip({ outcome }: { outcome: Outcome }) {
	const t = useT();
	return <Chip tone={APERTUS_WON[outcome] === false ? "bad" : "bot"}>{t.outcome[outcome] ?? outcome}</Chip>;
}

/** A story as a card: game, canton and outcome on top, the round below. */
export function StoryCard({ story, delay = 0 }: { story: EvidenceStory; delay?: number }) {
	const t = useT();
	const locale = useLocale();
	return (
		<Card tiltKey={story.id} delay={delay} className="mb-4 break-inside-avoid p-4">
			<div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
				<GameIcon game={story.game} className="size-6" />
				<span className="font-semibold">{pick(GAMES[story.game].name, locale)}</span>
				{story.canton && <Chip>{story.canton}</Chip>}
				<OutcomeChip outcome={story.outcome} />
				{story.flags ? (
					<Chip>
						<Icon name="flag" className="size-3.5" /> {t.flag.badge(story.flags)}
					</Chip>
				) : null}
				{story.reactions > 0 && (
					<span className="ml-auto flex items-center gap-1">
						<Icon name="laugh" className="size-4" /> {story.reactions}
					</span>
				)}
			</div>
			<StoryBody story={story} />
			{story.foundBy && <FoundBy {...story.foundBy} />}
		</Card>
	);
}

/** "Found by @leo, @mia and 3 others": credited names link to their pages, everyone else is counted. */
function FoundBy({ handles, others }: { handles: string[]; others: number }) {
	const t = useT();
	const shown = handles.slice(0, 3);
	const rest = others + handles.length - shown.length;
	return (
		<p className="mt-3 flex flex-wrap items-center gap-x-1.5 border-line border-t pt-3 text-muted text-sm">
			<Icon name="eye" className="size-4" />
			<span>{t.story.foundByLabel}</span>
			{shown.length === 0 ? (
				<span>{t.story.foundPlayers(rest)}</span>
			) : (
				<>
					{shown.map((handle, i) => (
						<span key={handle}>
							<Link to="/u/$handle" params={{ handle }} className="font-semibold text-ink underline-offset-2 hover:underline">
								@{handle}
							</Link>
							{i < shown.length - 1 && ","}
						</span>
					))}
					{rest > 0 && <span>{t.story.andOthers(rest)}</span>}
				</>
			)}
		</p>
	);
}
