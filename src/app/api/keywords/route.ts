import { NextResponse } from "next/server";

import { TOPIC_CATEGORIES, getCategoryById } from "@/lib/categories";
import {
  getInsightRange,
  getYesterdayRange,
  isInsightPeriod,
  type InsightPeriod,
} from "@/lib/dates";
import {
  DEVICE_FILTERS,
  isDeviceFilter,
  toApiDevice,
  type DeviceFilter,
} from "@/lib/device";
import { getSampleCategoryResult } from "@/lib/naver/mock";
import {
  hasSearchTrendCredentials,
  rankKeywordsBySearchTrend,
} from "@/lib/naver/search-trend";
import type { CategoryKeywordResult, KeywordsResponse } from "@/lib/naver/types";
import { takeRateLimit } from "@/lib/rate-limit";

const TOP_N = 100;

export async function GET(request: Request) {
  const limit = await takeRateLimit(request);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요." },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec ?? 60),
        },
      },
    );
  }

  const { searchParams } = new URL(request.url);
  const categoryParam =
    searchParams.get("category") ?? TOPIC_CATEGORIES[0].id;
  const forceSample = searchParams.get("sample") === "1";
  const periodParam = searchParams.get("period");
  const period: InsightPeriod = isInsightPeriod(periodParam)
    ? periodParam
    : "today";
  const deviceParam = searchParams.get("device");
  const device: DeviceFilter = isDeviceFilter(deviceParam)
    ? deviceParam
    : "all";
  const deviceLabel =
    DEVICE_FILTERS.find((item) => item.id === device)?.label ?? "전체";
  const apiDevice = toApiDevice(device);

  let { startDate, endDate, label: periodLabel } = getInsightRange(period);
  let rangeNote: string | undefined;

  if (categoryParam === "all") {
    return NextResponse.json(
      { error: "한 번에 하나의 분야만 조회할 수 있습니다." },
      { status: 400 },
    );
  }

  const category = getCategoryById(categoryParam);
  if (!category) {
    return NextResponse.json(
      { error: `지원하지 않는 분야입니다: ${categoryParam}` },
      { status: 400 },
    );
  }

  const rangeLabel = `${startDate} ~ ${endDate}`;

  if (forceSample || !hasSearchTrendCredentials()) {
    const payload: KeywordsResponse = {
      period,
      periodLabel,
      device,
      deviceLabel,
      startDate,
      endDate,
      results: [getSampleCategoryResult(category.id, rangeLabel, TOP_N)!],
      source: "sample",
      message: hasSearchTrendCredentials()
        ? "샘플 데이터를 표시합니다."
        : "NAVER_CLIENT_ID / NAVER_CLIENT_SECRET이 없어 샘플 데이터를 표시합니다. NAVER API HUB 검색어 트렌드 키를 등록해 주세요.",
    };
    return NextResponse.json(payload);
  }

  const clientId = process.env.NAVER_CLIENT_ID!.trim();
  const clientSecret = process.env.NAVER_CLIENT_SECRET!.trim();
  const scoreMode = period === "today" ? "latest" : "average";

  try {
    let keywords = await rankKeywordsBySearchTrend({
      keywords: category.keywords,
      startDate,
      endDate,
      clientId,
      clientSecret,
      device: apiDevice,
      topN: TOP_N,
      scoreMode,
      cacheKey: `${category.id}:${period}:${device}:${startDate}:${endDate}`,
    });

    if (period === "today" && keywords.every((item) => (item.ratio ?? 0) === 0)) {
      const fallback = getYesterdayRange();
      keywords = await rankKeywordsBySearchTrend({
        keywords: category.keywords,
        startDate: fallback.startDate,
        endDate: fallback.endDate,
        clientId,
        clientSecret,
        device: apiDevice,
        topN: TOP_N,
        scoreMode: "latest",
        cacheKey: `${category.id}:today-fallback:${device}:${fallback.startDate}`,
      });
      startDate = fallback.startDate;
      endDate = fallback.endDate;
      rangeNote =
        "오늘 집계가 아직 없어 최신 집계일(어제) 기준으로 표시합니다.";
    }

    const result: CategoryKeywordResult = {
      categoryId: category.id,
      categoryName: category.name,
      keywords,
      range: `${startDate} ~ ${endDate}`,
      source: "live",
      fetchedAt: new Date().toISOString(),
    };

    const payload: KeywordsResponse = {
      period,
      periodLabel,
      device,
      deviceLabel,
      startDate,
      endDate,
      results: [result],
      source: "live",
      message:
        rangeNote ??
        `검색어 트렌드 API(${deviceLabel})로 분야 시드 키워드 ${category.keywords.length}개를 비교한 상대 검색량 Top ${TOP_N}입니다. (네이버 전체 절대 순위가 아닙니다)`,
    };
    return NextResponse.json(payload);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "키워드를 불러오지 못했습니다.";

    const payload: KeywordsResponse = {
      period,
      periodLabel,
      device,
      deviceLabel,
      startDate,
      endDate,
      results: [getSampleCategoryResult(category.id, rangeLabel, TOP_N)!],
      source: "sample",
      message: `검색어 트렌드 조회에 실패해 샘플 데이터를 표시합니다. (${message})`,
    };
    return NextResponse.json(payload);
  }
}
