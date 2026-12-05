import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import type { Leaderboard as Board, Hunter, Scope } from "../../shared/api";
import { useCantonName, useFormat, useT } from "../i18n";
import { api } from "../lib/api";
import { usePlayerId } from "../lib/identity";
import { Chip, cx, DOT, Segmented } from "../ui/core";
import { Bars, ChartCard } from "./charts";

/** The sharpest players and cantons, each ranked by one rate that does not depend on who else was in the room. */
export function Leaderboard({ scope }: { scope: Scope }) {
	const t = useT();
	const player = usePlayerId();
	const board = useQuery({ queryKey: ["leaderboard", player, scope], queryFn: () => api.leaderboard(scope) });
	if (!board.data) return null;
	return (
		<div className="grid grid-cols-1 gap-6 lg:grid-cols-[3fr_2fr]">
			<Hunters board={board.data} />
			<ChartCard title={t.leaders.cantonsTitle} help={t.leaders.cantonsHelp}>
				<CantonBoard board={board.data} />
			</ChartCard>
		</div>
	);
}

function Hunters({ board }: { board: Board }) {
	const t = useT();
	const f = useFormat();
	const [picked, setPeriod] = useState<"week" | "all" | null>(null);
	// Open on this week, unless nobody qualifies yet and all time has someone to show.
	const period = picked ?? (board.week.length === 0 && board.all.length > 0 ? "all" : "week");
	const rows = board[period];
	return (
		<ChartCard title={t.leaders.title} help={t.leaders.help(board.minVotes)}>
			<div className="mb-4">
				<Segmented
					label={t.leaders.title}
					value={period}
					onChange={setPeriod}
					options={[
						{ value: "week", label: t.leaders.week },
						{ value: "all", label: t.leaders.all },
					]}
				/>
			</div>
			{rows.length === 0 ? (
				<p className="text-muted">{t.leaders.empty}</p>
			) : (
				<ol className="space-y-1">
					{rows.map((h, i) => (
						<Row key={h.handle} hunter={h} place={i + 1} you={board.you?.handle === h.handle} />
					))}
				</ol>
			)}
			{board.you && <p className="mt-4 border-line/30 border-t pt-3 text-muted text-sm">{youLine(board, t, f)}</p>}
		</ChartCard>
	);
}

function youLine(board: Board, t: ReturnType<typeof useT>, f: ReturnType<typeof useFormat>): string {
	const you = board.you as NonNullable<Board["you"]>;
	const standing = t.leaders.you(f.percent(you.rate), you.votes);
	if (!you.handle) return `${standing}${DOT}${t.leaders.claimToAppear}`;
	if (!you.credit) return `${standing}${DOT}${t.leaders.anonymous}`;
	if (you.votes < board.minVotes) return `${standing}${DOT}${t.leaders.moreVotes(board.minVotes - you.votes)}`;
	return standing;
}

function Row({ hunter, place, you }: { hunter: Hunter; place: number; you: boolean }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	return (
		<li>
			<Link
				to="/u/$handle"
				params={{ handle: hunter.handle }}
				className={cx(
					"flex min-h-11 items-center gap-3 rounded-control px-2 py-1.5 hover:bg-raised",
					you && "bg-raised ring-2 ring-accent",
				)}
			>
				<span
					className={cx(
						"display grid size-9 shrink-0 place-items-center rounded-full text-xl",
						place <= 3 ? "bg-accent text-on-accent" : "text-muted",
					)}
				>
					{place}
				</span>
				<span className="min-w-0 flex-1">
					<span className="flex items-center gap-2 font-semibold">
						<span className="truncate">@{hunter.handle}</span>
						{you && (
							<Chip tone="accent" className="shrink-0 py-0">
								{t.leaders.youChip}
							</Chip>
						)}
					</span>
					<span className="text-muted text-xs">
						{hunter.canton ? `${cantonName(hunter.canton)}${DOT}` : ""}
						{t.leaders.votes(hunter.votes)}
					</span>
				</span>
				<span className="display text-2xl tabular-nums">{f.percent(hunter.rate)}</span>
			</Link>
		</li>
	);
}

function CantonBoard({ board }: { board: Board }) {
	const cantonName = useCantonName();
	const t = useT();
	const f = useFormat();
	return (
		<Bars
			data={board.cantons.map((c) => ({
				key: c.canton,
				label: cantonName(c.canton),
				value: c.rate,
				display: f.percent(c.rate),
				tooltip: t.leaders.votes(c.votes),
			}))}
			max={1}
			empty={t.leaders.empty}
		/>
	);
}
