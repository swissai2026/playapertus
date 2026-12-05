import { keepPreviousData, QueryClient, queryOptions } from "@tanstack/react-query";
import { api } from "./api";

export const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false } } });

/** The queries of screens reached from elsewhere: shared so a link can warm them before the click. */
export const roundsQuery = queryOptions({ queryKey: ["rounds"], queryFn: api.rounds });

/** What this deployment has switched on; fixed for the life of the page. */
export const featuresQuery = queryOptions({ queryKey: ["features"], queryFn: api.features, staleTime: Number.POSITIVE_INFINITY });

export const dailyQuery = queryOptions({ queryKey: ["daily"], queryFn: api.daily, retry: false });

/** The findings, for every model or for one. */
export const findingsQuery = (model: string | null = null) =>
	queryOptions({
		queryKey: ["findings", model],
		queryFn: () => api.findings(model),
		placeholderData: keepPreviousData,
	});
