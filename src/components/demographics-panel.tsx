"use client";

import { useEffect, useState } from "react";

import type { InsightPeriod } from "@/lib/dates";
import type { DeviceFilter } from "@/lib/device";
import type { KeywordDemographics, ShareItem } from "@/lib/naver/demographics";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type Props = {
  keyword: string;
  period: InsightPeriod;
  device: DeviceFilter;
};

function ShareBars({
  title,
  items,
  accentClass,
}: {
  title: string;
  items: ShareItem[];
  accentClass: string;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-emerald-950">{title}</p>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-xs text-emerald-900/70">
              <span>{item.label}</span>
              <span className="font-[family-name:var(--font-display)] text-sm font-semibold text-emerald-900">
                {item.share.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-emerald-900/8">
              <div
                className={cn("h-full rounded-full transition-all duration-500", accentClass)}
                style={{ width: `${Math.min(item.share, 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function DemographicsPanel({ keyword, period, device }: Props) {
  const [data, setData] = useState<KeywordDemographics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams({
      keyword,
      period,
      device,
    });

    fetch(`/api/keywords/demographics?${params.toString()}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "비중을 불러오지 못했습니다.");
        }
        return (await response.json()) as KeywordDemographics;
      })
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "비중을 불러오지 못했습니다.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [keyword, period, device]);

  if (loading) {
    return (
      <div className="mt-3 grid gap-4 rounded-2xl border border-emerald-900/10 bg-white/90 p-4 sm:grid-cols-2">
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
        {error || "비중 데이터가 없습니다."}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-2xl border border-emerald-900/10 bg-white/90 p-4">
      {data.message ? (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {data.message}
        </p>
      ) : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <ShareBars
          title="성별 비중"
          items={data.gender}
          accentClass="bg-emerald-700"
        />
        <ShareBars
          title="연령대 비중"
          items={data.ages}
          accentClass="bg-sky-700"
        />
      </div>
    </div>
  );
}
