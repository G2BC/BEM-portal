import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router";

/**
 * Scrolls to the top on a new page. Back and Forward (POP) are left alone, so a page can
 * restore its own position (Explorar does, for the taxonomy tree).
 */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === "POP") return;
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  }, [pathname, navigationType]);

  return null;
}
