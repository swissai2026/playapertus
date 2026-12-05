import type { ReactNode } from "react";
import type { EvidenceStory } from "../../shared/api";
import { type CantonCode, canton, isCantonCode } from "../../shared/cantons";
import { APERTUS_WON } from "../../shared/evidence";
import { GAMES } from "../../shared/games";
import { pick } from "../../shared/locale";
import { GameIcon } from "../games/icons";
import { useLocale, useT } from "../i18n";
import { Card, Chip, cx } from "../ui/core";
import { Icon } from "../ui/icons";

const text = (value: unknown) => (typeof value === "string" ? value : null);
const num = (value: unknown) => (typeof value === "number" ? value : null);

/** One round told the way its game sees it: a fake answer, a guessed canton, a translation chain... */
export function StoryBody({ story }: { story: EvidenceStory }) {
	const t = useT();
	const d = story.detail;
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
					{APERTUS_WON[story.outcome] === false && text(d.meaning) && <Line label={t.story.really}>{text(d.meaning)}</Line>}
				</div>
			);
		case "wherefrom": {
			const guess = text(d.guess);
			const km = num(d.km);
			return (
				<div className="space-y-2">
					<Quote>{story.prompt}</Quote>
					{guess && isCantonCode(guess) && (
						<Line label={t.story.guessed} tone={toneOf(story)}>
							{canton(guess).name}
							{km !== null && km > 0 && <span className="text-muted"> · {t.games.wherefrom.distance(km)}</span>}
						</Line>
					)}
					{story.canton && <Line label={t.story.from}>{canton(story.canton as CantonCode).name}</Line>}
				</div>
			);
		}
		case "cliche": {
			const groups = Array.isArray(d.groups) ? (d.groups as { text: string; n: number; predicted?: boolean }[]).slice(0, 4) : [];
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
									{i > 0 && <span className="text-muted"> · </span>}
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
		case "telephone": {
			const route = Array.isArray(d.route) ? (d.route as string[]) : [];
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
					{story.reason && story.reason !== "none" && <p className="text-muted text-xs">{t.reason[story.reason]}</p>}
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
				<Chip tone={APERTUS_WON[story.outcome] === false ? "bad" : "bot"}>{t.outcome[story.outcome] ?? story.outcome}</Chip>
				{story.reactions > 0 && (
					<span className="ml-auto flex items-center gap-1">
						<Icon name="laugh" className="size-4" /> {story.reactions}
					</span>
				)}
			</div>
			<StoryBody story={story} />
		</Card>
	);
}
