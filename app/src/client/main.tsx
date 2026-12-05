import "./styles/app.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider, loadMessages } from "./i18n";
import { getSettings } from "./lib/settings";
import { router } from "./router";
import { StyleProvider } from "./styles/StyleProvider";
import { Spinner } from "./ui/core";

const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false } } });

const root = document.getElementById("root");
if (!root) throw new Error("missing #root");

// The first screen reads in its own language, never a flash of English.
await loadMessages(getSettings().locale);

createRoot(root).render(
	<StrictMode>
		<QueryClientProvider client={queries}>
			<I18nProvider>
				<StyleProvider>
					<MotionConfig reducedMotion="user">
						<Suspense
							fallback={
								<div className="grid min-h-dvh place-items-center text-accent-ink">
									<Spinner />
								</div>
							}
						>
							<RouterProvider router={router} />
						</Suspense>
					</MotionConfig>
				</StyleProvider>
			</I18nProvider>
		</QueryClientProvider>
	</StrictMode>,
);
