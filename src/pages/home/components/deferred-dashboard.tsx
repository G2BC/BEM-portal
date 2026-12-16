import { Suspense, lazy, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

const HomeDashboard = lazy(() => import("@/pages/explore"));

/**
 * Dashboard section of the home page (BEM-78). Its code and its data are only
 * requested when the section comes near the viewport, so the hero stays light.
 */
export function DeferredDashboard() {
  const { t } = useTranslation();
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const element = sentinelRef.current;
    if (!element || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px 0px" }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <section aria-labelledby="home-dashboard-title" className="bg-white pb-20 pt-16">
      <div className="container mx-auto px-4">
        <h2
          id="home-dashboard-title"
          className="max-w-[760px] font-hero text-[34px] font-semibold leading-[1.1] tracking-[-0.02em] text-[#131313] md:text-[48px]"
        >
          {t("home.dashboard.title")}
        </h2>
        <p className="mt-4 max-w-[680px] text-lg leading-7 text-[#737373]">
          {t("home.dashboard.description")}
        </p>
      </div>
      <div ref={sentinelRef} className="mt-10 min-h-[136px]">
        {visible && (
          <Suspense
            fallback={
              <div className="min-h-[136px] w-full bg-[#131313]" aria-busy="true">
                <span className="sr-only">{t("home.dashboard.loading")}</span>
              </div>
            }
          >
            <HomeDashboard />
          </Suspense>
        )}
      </div>
    </section>
  );
}
