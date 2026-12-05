import "./styles/app.css";
import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { MotionConfig } from "motion/react";
import { StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { I18nProvider, loadMessages } from "./i18n";
import { queries } from "./lib/queries";
import { getSettings } from "./lib/settings";
import { reportVitals } from "./lib/vitals";
import { router } from "./router";
import { loadStyle } from "./styles/load";
import { StyleProvider } from "./styles/StyleProvider";
import { Spinner } from "./ui/core";

const root = document.getElementById("root");
if (!root) throw new Error("missing #root");

// The first screen reads in its own language and its own style, never a flash of English or of another palette.
const { locale, style } = getSettings();
await Promise.all([loadMessages(locale), loadStyle(style)]);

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

void reportVitals();
