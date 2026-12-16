import { DEFAULT_LOCALE } from "@/lib/lang";
import type { ReactNode } from "react";
import { Navigate, useLocation, useParams } from "react-router";

/** Query parameters of the species list, which lived at /explorar before it became /busca. */
const SEARCH_LIST_PARAMS = ["search", "bem", "distributions", "conservation"];

/**
 * /explorar is the data dashboard. Old links to the species list (/explorar?bem=...)
 * are sent to /busca with the same query string, replacing the history entry.
 */
export function ExploreRoute({ page }: { page: ReactNode }) {
  const { lang } = useParams();
  const { search, hash } = useLocation();
  const params = new URLSearchParams(search);

  if (SEARCH_LIST_PARAMS.some((key) => params.has(key))) {
    return <Navigate to={`/${lang ?? DEFAULT_LOCALE}/busca${search}${hash}`} replace />;
  }
  return page;
}
