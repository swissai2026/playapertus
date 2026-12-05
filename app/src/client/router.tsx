import { createRootRoute, createRoute, createRouter, lazyRouteComponent, Outlet, redirect } from "@tanstack/react-router";
import { dailyQuery, featuresQuery, findingsQuery, queries, roundsQuery } from "./lib/queries";
import { useSeo } from "./lib/seo";
import { HomePage } from "./pages/Home";
import { NotFoundPage } from "./pages/NotFound";

function RootRoute() {
	useSeo();
	return <Outlet />;
}

const root = createRootRoute({ component: RootRoute, notFoundComponent: NotFoundPage });

// Loaders start their queries. Home never waits for them; a screen that would otherwise open empty and jump
// waits briefly, and a hover or touch that preloaded the route has the data ready by the click.
const PATIENCE_MS = 400;
const briefly = (load: Promise<unknown>) =>
	Promise.race([load, new Promise((done) => setTimeout(done, PATIENCE_MS))]).then(() => undefined);

const home = createRoute({
	getParentRoute: () => root,
	path: "/",
	component: HomePage,
	loader: () => {
		void queries.prefetchQuery(roundsQuery);
		void queries.prefetchQuery(dailyQuery);
	},
});

const party = createRoute({
	getParentRoute: () => root,
	path: "/p/$code",
	validateSearch: (search: Record<string, unknown>): { screen?: boolean } => (search.screen ? { screen: true } : {}),
	component: lazyRouteComponent(() => import("./pages/Party")),
});

// A shared result link is a picture for chat apps; people who open it land on home.
const result = createRoute({
	getParentRoute: () => root,
	path: "/r/$code",
	beforeLoad: () => {
		throw redirect({ to: "/", replace: true });
	},
});

const daily = createRoute({
	getParentRoute: () => root,
	path: "/daily",
	component: lazyRouteComponent(() => import("./pages/Daily")),
	loader: () => briefly(queries.prefetchQuery(dailyQuery)),
});
const findings = createRoute({
	getParentRoute: () => root,
	path: "/findings",
	component: lazyRouteComponent(() => import("./pages/Findings")),
	loader: () => briefly(queries.prefetchQuery(findingsQuery())),
});
const me = createRoute({
	getParentRoute: () => root,
	path: "/me",
	component: lazyRouteComponent(() => import("./pages/Me")),
	loader: () => briefly(queries.prefetchQuery(featuresQuery)),
});
const emailLink = createRoute({
	getParentRoute: () => root,
	path: "/email",
	validateSearch: (search: Record<string, unknown>): { do: "confirm" | "signin"; token: string } => ({
		do: search.do === "confirm" ? "confirm" : "signin",
		token: typeof search.token === "string" ? search.token : "",
	}),
	component: lazyRouteComponent(() => import("./pages/EmailLink")),
});
const profile = createRoute({
	getParentRoute: () => root,
	path: "/u/$handle",
	component: lazyRouteComponent(() => import("./pages/Profile")),
});
const privacy = createRoute({
	getParentRoute: () => root,
	path: "/privacy",
	component: lazyRouteComponent(() => import("./pages/Legal"), "Privacy"),
});
const terms = createRoute({
	getParentRoute: () => root,
	path: "/terms",
	component: lazyRouteComponent(() => import("./pages/Legal"), "Terms"),
});
const about = createRoute({
	getParentRoute: () => root,
	path: "/about",
	component: lazyRouteComponent(() => import("./pages/Legal"), "About"),
});

const tree = root.addChildren([home, party, result, daily, findings, me, emailLink, profile, privacy, terms, about]);

export const router = createRouter({ routeTree: tree, defaultPreload: "intent", scrollRestoration: true });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
