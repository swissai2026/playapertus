import { createRootRoute, createRoute, createRouter, Outlet } from "@tanstack/react-router";
import { lazy } from "react";
import { HomePage } from "./pages/Home";
import { NotFoundPage } from "./pages/NotFound";

const PartyPage = lazy(() => import("./pages/Party"));
const DailyPage = lazy(() => import("./pages/Daily"));
const AtlasPage = lazy(() => import("./pages/Atlas"));
const MePage = lazy(() => import("./pages/Me"));
const LegalPage = lazy(() => import("./pages/Legal"));
const ProfilePage = lazy(() => import("./pages/Profile"));

const root = createRootRoute({ component: Outlet, notFoundComponent: NotFoundPage });

const home = createRoute({ getParentRoute: () => root, path: "/", component: HomePage });

const party = createRoute({
	getParentRoute: () => root,
	path: "/p/$code",
	validateSearch: (search: Record<string, unknown>): { screen?: boolean } => (search.screen ? { screen: true } : {}),
	component: function PartyRoute() {
		const { code } = party.useParams();
		const { screen } = party.useSearch();
		return <PartyPage code={code.toUpperCase()} screen={screen === true} />;
	},
});

const daily = createRoute({ getParentRoute: () => root, path: "/daily", component: () => <DailyPage /> });
const atlas = createRoute({ getParentRoute: () => root, path: "/atlas", component: () => <AtlasPage /> });
const me = createRoute({ getParentRoute: () => root, path: "/me", component: () => <MePage /> });
const profile = createRoute({
	getParentRoute: () => root,
	path: "/u/$handle",
	component: function ProfileRoute() {
		const { handle } = profile.useParams();
		return <ProfilePage handle={handle.toLowerCase()} />;
	},
});
const privacy = createRoute({ getParentRoute: () => root, path: "/privacy", component: () => <LegalPage doc="privacy" /> });
const terms = createRoute({ getParentRoute: () => root, path: "/terms", component: () => <LegalPage doc="terms" /> });

const tree = root.addChildren([home, party, daily, atlas, me, profile, privacy, terms]);

export const router = createRouter({ routeTree: tree, defaultPreload: "intent", scrollRestoration: true });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
