import { keepPreviousData, QueryClient, queryOptions } from "@tanstack/react-query";
import type { Scope } from "../../shared/api";
import { api } from "./api";

export const queries = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, refetchOnWindowFocus: false } } });

/** The queries of screens reached from elsewhere: shared so a link can warm them before the click. */
export const roundsQuery = queryOptions({ queryKey: ["rounds"], queryFn: api.rounds });

export const dailyQuery = queryOptions({ queryKey: ["daily"], queryFn: api.daily, retry: false });

export const atlasQuery = (scope: Scope) =>
	queryOptions({
		queryKey: ["atlas", scope],
		queryFn: () => api.atlas(scope),
		refetchInterval: 30_000,
		placeholderData: keepPreviousData,
	});
