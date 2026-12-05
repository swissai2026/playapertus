import { lazy, type ReactNode, Suspense } from "react";
import type { GameId } from "../../shared/games";
import { useT } from "../i18n";
import { BluffExample } from "./examples/bluff";
import { ClicheExample } from "./examples/cliche";
import { ImpostorExample } from "./examples/impostor";
import { PainterExample } from "./examples/painter";
import { TelephoneExample } from "./examples/telephone";
import { TourExample } from "./examples/tour";

/** Its scene draws the Swiss map, which is fetched apart from the other games (see `preloadGameViews`). */
const WherefromExample = lazy(() => import("./examples/wherefrom").then((m) => ({ default: m.WherefromExample })));

const SCENES: Record<GameId, ReactNode> = {
	impostor: <ImpostorExample />,
	bluff: <BluffExample />,
	wherefrom: <WherefromExample />,
	cliche: <ClicheExample />,
	telephone: <TelephoneExample />,
	tour: <TourExample />,
	painter: <PainterExample />,
};

/**
 * A looping scripted round with fake players and the real components, that holds
 * its size throughout: every step takes its place before it appears.
 */
export function ExampleRound({ game, className }: { game: GameId; className?: string }) {
	const t = useT();
	return (
		<figure className={className}>
			<figcaption className="label mb-2">{t.example.title}</figcaption>
			<p className="sr-only">{t.example[game].alt}</p>
			<div aria-hidden className="card p-3">
				<Suspense fallback={<div className="aspect-[4/3]" />}>{SCENES[game]}</Suspense>
			</div>
		</figure>
	);
}
