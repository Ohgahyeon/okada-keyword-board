"use client";

import { useEffect, useState, useTransition } from "react";
import {
  CalendarDays,
  RefreshCw,
  Search,
  Sparkles,
  TriangleAlert,
} from "lucide-react";

import { DemographicsPanel } from "@/components/demographics-panel";
import { TOPIC_CATEGORIES } from "@/lib/categories";
import { INSIGHT_PERIODS, type InsightPeriod } from "@/lib/dates";
import { DEVICE_FILTERS, type DeviceFilter } from "@/lib/device";
import type { KeywordsResponse } from "@/lib/naver/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; data: KeywordsResponse }
  | { status: "error"; message: string };

export function KeywordBoard() {
  const [categoryId, setCategoryId] = useState(TOPIC_CATEGORIES[0].id);
  const [period, setPeriod] = useState<InsightPeriod>("today");
  const [device, setDevice] = useState<DeviceFilter>("all");
  const [selectedKeyword, setSelectedKeyword] = useState<string | null>(null);
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [isPending, startTransition] = useTransition();

  const load = (
    nextCategoryId: string,
    nextPeriod: InsightPeriod,
    nextDevice: DeviceFilter,
  ) => {
    startTransition(async () => {
      setState({ status: "loading" });
      try {
        const params = new URLSearchParams({
          category: nextCategoryId,
          period: nextPeriod,
          device: nextDevice,
        });
        const response = await fetch(`/api/keywords?${params.toString()}`, {
          cache: "no-store",
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(payload?.error || "키워드를 불러오지 못했습니다.");
        }
        const data = (await response.json()) as KeywordsResponse;
        setSelectedKeyword(null);
        setState({ status: "ready", data });
      } catch (error) {
        setState({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "키워드를 불러오지 못했습니다.",
        });
      }
    });
  };

  useEffect(() => {
    load(categoryId, period, device);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initial load only
  }, []);

  const onSelectCategory = (id: string) => {
    setCategoryId(id);
    load(id, period, device);
  };

  const onSelectPeriod = (nextPeriod: InsightPeriod) => {
    setPeriod(nextPeriod);
    load(categoryId, nextPeriod, device);
  };

  const onSelectDevice = (nextDevice: DeviceFilter) => {
    setDevice(nextDevice);
    load(categoryId, period, nextDevice);
  };

  const active = TOPIC_CATEGORIES.find((c) => c.id === categoryId);
  const result =
    state.status === "ready" ? state.data.results[0] ?? null : null;
  const busy = state.status === "loading" || isPending;
  const hasKeywords = Boolean(result && result.keywords.length > 0);
  const keywordCount = result?.keywords.length ?? 0;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="relative overflow-hidden rounded-[2rem] border border-emerald-900/10 bg-[radial-gradient(circle_at_top_left,#d8f3dc_0%,transparent_42%),radial-gradient(circle_at_80%_20%,#c7e8ff_0%,transparent_35%),linear-gradient(160deg,#f4fbf6_0%,#eef6f1_45%,#e7f0ea_100%)] px-6 py-10 sm:px-10">
        <div className="pointer-events-none absolute -right-8 top-6 h-40 w-40 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-28 w-56 rounded-full bg-sky-300/20 blur-3xl" />

        <p className="font-[family-name:var(--font-display)] text-sm font-semibold tracking-[0.18em] text-emerald-800 uppercase">
          Keyword Board
        </p>
        <h1 className="mt-3 max-w-2xl font-[family-name:var(--font-display)] text-4xl leading-tight font-semibold tracking-tight text-emerald-950 sm:text-5xl">
          블로그 유입용 검색어 트렌드 Top 100
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-emerald-950/70 sm:text-lg">
          오늘·최근 7일·최근 1달 기준으로, 분야별 시드 키워드의 네이버 검색
          관심도를 비교해 상위 100개를 보여줍니다. 글감·제목 후보를 고를 때
          참고하세요.
        </p>

        <div className="mt-6 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex flex-wrap rounded-full border border-emerald-900/10 bg-white/80 p-1">
              {INSIGHT_PERIODS.map((item) => {
                const selected = item.id === period;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectPeriod(item.id)}
                    disabled={busy}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-sm font-medium transition duration-200",
                      selected
                        ? "bg-emerald-800 text-white"
                        : "text-emerald-900/70 hover:bg-emerald-50",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <div className="inline-flex flex-wrap rounded-full border border-emerald-900/10 bg-white/80 p-1">
              {DEVICE_FILTERS.map((item) => {
                const selected = item.id === device;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectDevice(item.id)}
                    disabled={busy}
                    className={cn(
                      "rounded-full px-3.5 py-1.5 text-sm font-medium transition duration-200",
                      selected
                        ? "bg-sky-800 text-white"
                        : "text-emerald-900/70 hover:bg-sky-50",
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge
              variant="secondary"
              className="rounded-full bg-white/80 text-emerald-900"
            >
              <CalendarDays className="size-3.5" />
              {state.status === "ready"
                ? `${state.data.periodLabel} · ${state.data.deviceLabel}`
                : `${INSIGHT_PERIODS.find((item) => item.id === period)?.label} · ${DEVICE_FILTERS.find((item) => item.id === device)?.label}`}
            </Badge>
            {state.status === "ready" && (
              <Badge
                variant="secondary"
                className={cn(
                  "rounded-full",
                  state.data.source === "live"
                    ? "bg-emerald-700 text-white"
                    : "bg-amber-100 text-amber-900",
                )}
              >
                {state.data.source === "live" ? (
                  <>
                    <Sparkles className="size-3.5" />
                    검색어 트렌드
                  </>
                ) : (
                  <>
                    <TriangleAlert className="size-3.5" />
                    샘플 데이터
                  </>
                )}
              </Badge>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-full border-emerald-900/15 bg-white/70"
              disabled={busy}
              onClick={() => load(categoryId, period, device)}
            >
              <RefreshCw className={cn("size-3.5", busy && "animate-spin")} />
              새로고침
            </Button>
          </div>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="space-y-2">
          <p className="px-2 text-xs font-semibold tracking-[0.16em] text-emerald-900/50 uppercase">
            분야 선택
          </p>
          <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {TOPIC_CATEGORIES.map((category) => {
              const selected = category.id === categoryId;
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => onSelectCategory(category.id)}
                  className={cn(
                    "min-w-[9.5rem] rounded-2xl border px-4 py-3 text-left transition duration-200 lg:min-w-0",
                    selected
                      ? "border-emerald-700 bg-emerald-800 text-white shadow-[0_12px_30px_-18px_rgba(6,78,59,0.8)]"
                      : "border-emerald-900/10 bg-white/70 text-emerald-950 hover:border-emerald-700/30 hover:bg-emerald-50",
                  )}
                >
                  <span className="block text-sm font-semibold">
                    {category.name}
                  </span>
                  <span
                    className={cn(
                      "mt-1 block text-xs",
                      selected ? "text-emerald-100/80" : "text-emerald-900/50",
                    )}
                  >
                    {category.description}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="space-y-4">
          <Card className="border-emerald-900/10 bg-white/80 shadow-none">
            <CardHeader className="gap-2">
              <CardTitle className="font-[family-name:var(--font-display)] text-2xl text-emerald-950">
                {active?.name ?? "분야"}
              </CardTitle>
              <CardDescription className="text-emerald-900/60">
                {state.status === "ready"
                  ? `${state.data.periodLabel} · ${state.data.deviceLabel} · ${state.data.startDate} ~ ${state.data.endDate} · Top ${keywordCount}`
                  : "선택한 분야의 검색어 트렌드 Top 100을 불러오는 중입니다. 시드가 많아 수 초 걸릴 수 있습니다."}
              </CardDescription>
              {state.status === "ready" && state.data.message ? (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  {state.data.message}
                </p>
              ) : null}
            </CardHeader>
            <CardContent>
              {state.status === "error" ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-rose-900">
                  <p className="font-medium">{state.message}</p>
                  <Button
                    type="button"
                    className="mt-4"
                    onClick={() => load(categoryId, period, device)}
                  >
                    다시 시도
                  </Button>
                </div>
              ) : null}

              {busy ? (
                <div className="space-y-3">
                  {Array.from({ length: 12 }).map((_, index) => (
                    <Skeleton key={index} className="h-12 w-full rounded-2xl" />
                  ))}
                </div>
              ) : null}

              {state.status === "ready" && hasKeywords ? (
                <ol className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
                  {result!.keywords.map((item, index) => {
                    const open = selectedKeyword === item.keyword;
                    return (
                      <li
                        key={`${item.rank}-${item.keyword}`}
                        className="keyword-row"
                        style={{
                          animationDelay: `${Math.min(index, 40) * 18}ms`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedKeyword(open ? null : item.keyword)
                          }
                          className={cn(
                            "group flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left transition duration-200 hover:-translate-y-0.5",
                            open
                              ? "border-emerald-700/40 bg-emerald-50"
                              : "border-emerald-900/8 bg-[linear-gradient(90deg,rgba(236,253,245,0.85),rgba(255,255,255,0.95))] hover:border-emerald-700/25",
                          )}
                        >
                          <span
                            className={cn(
                              "flex size-10 shrink-0 items-center justify-center rounded-xl font-[family-name:var(--font-display)] text-base font-semibold",
                              item.rank <= 3
                                ? "bg-emerald-800 text-white"
                                : item.rank <= 10
                                  ? "bg-emerald-100 text-emerald-900"
                                  : "bg-white text-emerald-900/70",
                            )}
                          >
                            {item.rank}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-base font-semibold text-emerald-950">
                              {item.keyword}
                            </p>
                            <p className="text-xs text-emerald-900/45">
                              {open
                                ? "성별·연령 비중 보는 중 · 다시 누르면 닫힘"
                                : "클릭하면 성별·연령 비중 보기"}
                            </p>
                          </div>
                          {typeof item.ratio === "number" ? (
                            <div className="hidden text-right sm:block">
                              <p className="text-xs tracking-wide text-emerald-900/45 uppercase">
                                상대지수
                              </p>
                              <p className="font-[family-name:var(--font-display)] text-lg font-semibold text-emerald-800">
                                {item.ratio.toFixed(1)}
                              </p>
                            </div>
                          ) : null}
                        </button>
                        {open ? (
                          <DemographicsPanel
                            keyword={item.keyword}
                            period={period}
                            device={device}
                          />
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              ) : null}

              {state.status === "ready" && !hasKeywords && !busy ? (
                <p className="rounded-2xl border border-dashed border-emerald-900/15 px-4 py-10 text-center text-emerald-900/60">
                  <Search className="mx-auto mb-3 size-5 opacity-50" />
                  이 기간에는 표시할 키워드가 없습니다. 최근 7일 또는 1달로 바꿔
                  보세요.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
