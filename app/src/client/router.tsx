import { createRootRoute, createRoute, createRouter, Outlet, redirect } from "@tanstack/react-router";
import { lazy } from "react";
import { useSeo } from "./lib/seo";
import { HomePage } from "./pages/Home";
import { NotFoundPage } from "./pages/NotFound";

const PartyPage = lazy(() => import("./pages/Party"));
const DailyPage = lazy(() => import("./pages/Daily"));
const AtlasPage = lazy(() => import("./pages/Atlas"));
const MePage = lazy(() => import("./pages/Me"));
const LegalPage = lazy(() => import("./pages/Legal"));
const EmailLinkPage = lazy(() => import("./pages/EmailLink"));
const ProfilePage = lazy(() => import("./pages/Profile"));

function RootRoute() {
	useSeo();
	return <Outlet />;
}

const root = createRootRoute({ component: RootRoute, notFoundComponent: NotFoundPage });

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

// A shared result link is a picture for chat apps; people who open it land on home.
const result = createRoute({
	getParentRoute: () => root,
	path: "/r/$code",
	beforeLoad: () => {
		throw redirect({ to: "/", replace: true });
	},
});

const daily = createRoute({ getParentRoute: () => root, path: "/daily", component: () => <DailyPage /> });
const atlas = createRoute({ getParentRoute: () => root, path: "/atlas", component: () => <AtlasPage /> });
const me = createRoute({ getParentRoute: () => root, path: "/me", component: () => <MePage /> });
const emailLink = createRoute({
	getParentRoute: () => root,
	path: "/email",
	validateSearch: (search: Record<string, unknown>): { do: "confirm" | "signin"; token: string } => ({
		do: search.do === "confirm" ? "confirm" : "signin",
		token: typeof search.token === "string" ? search.token : "",
	}),
	component: function EmailLinkRoute() {
		const { do: kind, token } = emailLink.useSearch();
		return <EmailLinkPage kind={kind} token={token} />;
	},
});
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

const tree = root.addChildren([home, party, result, daily, atlas, me, emailLink, profile, privacy, terms]);

export const router = createRouter({ routeTree: tree, defaultPreload: "intent", scrollRestoration: true });

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}
