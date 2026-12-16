import { CLASSIFICATION_COLORS, type Classification } from "@/constants/bem_classifications";
import { useTranslation } from "react-i18next";
import { CATEGORIES } from "../constants";
import type { MapSpecies } from "../types";

/** Category counts as swatch rows; identity never relies on colour alone (code is printed). */
export function CategoryRows({
  list,
  formatNumber,
}: {
  list: MapSpecies[];
  formatNumber: (_value: number) => string;
}) {
  const counts: Record<string, number> = {};
  for (const item of list) if (item.bem) counts[item.bem] = (counts[item.bem] ?? 0) + 1;
  const codes = CATEGORIES.filter((code) => counts[code]);
  if (!codes.length) return null;
  return (
    <div className="mt-1 grid grid-cols-[auto_auto_1fr] items-center gap-x-2">
      {codes.map((code) => (
        <div key={code} className="contents">
          <i
            className="h-2.5 w-2.5 rounded-sm"
            style={{ background: CLASSIFICATION_COLORS[code as Classification] }}
          />
          <b className="text-white">{formatNumber(counts[code])}</b>
          <span>{code}</span>
        </div>
      ))}
    </div>
  );
}

interface StateTipProps {
  name: string;
  uf: string;
  count: { n: number; base: number; full: number; list: MapSpecies[] };
  showTotal: boolean;
  showShare: boolean;
  active: boolean;
  speciesText: (_count: number) => string;
  formatNumber: (_value: number) => string;
  formatPercent: (_value: number) => string;
}

export function StateTip({
  name,
  uf,
  count,
  showTotal,
  showShare,
  active,
  speciesText,
  formatNumber,
  formatPercent,
}: StateTipProps) {
  const { t } = useTranslation();
  return (
    <>
      <b className="text-white">
        {name} ({uf})
      </b>
      <br />
      {speciesText(count.n)}
      {showTotal && (
        <span className="text-white/65">
          {" "}
          {t("distribution_page.tip.of_total", { total: formatNumber(count.full) })}
        </span>
      )}
      {showShare && count.base > 0 && (
        <>
          <br />
          {t("distribution_page.tip.share", {
            share: formatPercent(count.n / count.base),
            base: formatNumber(count.base),
          })}
        </>
      )}
      <CategoryRows list={count.list} formatNumber={formatNumber} />
      <div className="mt-1 text-white/65">
        {active ? t("distribution_page.tip.active") : t("distribution_page.tip.click")}
      </div>
    </>
  );
}
