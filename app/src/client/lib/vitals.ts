import { router } from "../router";

/**
 * Core Web Vitals of real visits. In development they print to the console; in
 * production each one is sent as a tiny beacon with no identifier, no URL and
 * no user agent: the metric, its rating and the route pattern it happened on.
 */
export async function reportVitals() {
	const { onCLS, onFCP, onINP, onLCP, onTTFB } = await import("web-vitals");
	const send = (metric: { name: string; value: number; rating: string }) => {
		const route = router.state.matches.at(-1)?.routeId ?? "?";
		if (import.meta.env.DEV) {
			console.info(`[vitals] ${metric.name} ${metric.value.toFixed(metric.name === "CLS" ? 3 : 0)} (${metric.rating}) ${route}`);
			return;
		}
		const body = JSON.stringify({
			name: metric.name,
			value: Math.round(metric.name === "CLS" ? metric.value * 1000 : metric.value),
			rating: metric.rating,
			route,
			wide: window.innerWidth >= 768,
		});
		navigator.sendBeacon("/api/vitals", new Blob([body], { type: "application/json" }));
	};
	for (const observe of [onCLS, onFCP, onINP, onLCP, onTTFB]) observe(send);
}
