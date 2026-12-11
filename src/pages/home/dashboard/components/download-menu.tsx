import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Download } from "lucide-react";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import type { DownloadFormat, DownloadScope } from "../types";

interface DownloadMenuProps {
  label: string;
  tone: "dark" | "light";
  /** Scopes offered; a table download only offers the current selection. */
  scopes: { scope: DownloadScope; label: string; disabled?: boolean }[];
  onDownload: (_format: DownloadFormat, _scope: DownloadScope) => void;
  className?: string;
}

const FORMATS: { format: DownloadFormat; key: string }[] = [
  { format: "csv", key: "csv" },
  { format: "json", key: "json" },
];

export function DownloadMenu({ label, tone, scopes, onDownload, className }: DownloadMenuProps) {
  const { t } = useTranslation();

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          tone === "dark"
            ? "border-white/25 bg-transparent text-white hover:bg-[#242424]"
            : "border-[#d4d4d4] bg-white text-[#131313] hover:bg-[#f5f5f5]",
          className
        )}
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {scopes.map(({ scope, label: scopeLabel, disabled }, index) => (
          <Fragment key={scope}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              {scopeLabel}
            </DropdownMenuLabel>
            {FORMATS.map(({ format, key }) => (
              <DropdownMenuItem
                key={format}
                disabled={disabled}
                onSelect={() => onDownload(format, scope)}
              >
                {t(`home.dashboard.download.${key}`)}
              </DropdownMenuItem>
            ))}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
