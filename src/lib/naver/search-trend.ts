import type { KeywordRank } from "@/lib/naver/types";

type TrendResponse = {
  results?: Array<{
    title: string;
    keywords?: string[];
    data?: Array<{ period: string; ratio: number }>;
  }>;
  errorMessage?: string;
  errorCode?: string;
  message?: string;
};

type ScoreMode = "latest" | "average";

function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    groups.push(items.slice(i, i + size));
  }
  return groups;
}

function latestRatio(
  data: Array<{ period: string; ratio: number }> | undefined,
): number {
  if (!data?.length) return 0;
  return data[data.length - 1]?.ratio ?? 0;
}

function averageRatio(
  data: Array<{ period: string; ratio: number }> | undefined,
): number {
  if (!data?.length) return 0;
  const sum = data.reduce((acc, row) => acc + (row.ratio ?? 0), 0);
  return sum / data.length;
}

function pickScore(
  data: Array<{ period: string; ratio: number }> | undefined,
  mode: ScoreMode,
): number {
  return mode === "latest" ? latestRatio(data) : averageRatio(data);
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;

  async function run() {
    while (next < items.length) {
      const current = next;
      next += 1;
      results[current] = await worker(items[current], current);
    }
  }

  const runners = Array.from(
    { length: Math.min(concurrency, items.length || 1) },
    () => run(),
  );
  await Promise.all(runners);
  return results;
}

async function postSearchTrend(options: {
  clientId: string;
  clientSecret: string;
  startDate: string;
  endDate: string;
  device?: "pc" | "mo";
  gender?: "m" | "f";
  ages?: string[];
  keywordGroups: Array<{ groupName: string; keywords: string[] }>;
}): Promise<TrendResponse> {
  const body = JSON.stringify({
    startDate: options.startDate,
    endDate: options.endDate,
    timeUnit: "date",
    keywordGroups: options.keywordGroups,
    ...(options.device ? { device: options.device } : {}),
    ...(options.gender ? { gender: options.gender } : {}),
    ...(options.ages?.length ? { ages: options.ages } : {}),
  });

  const endpoints = [
    {
      url: "https://naverapihub.apigw.ntruss.com/search-trend/v1/search",
      headers: {
        "Content-Type": "application/json",
        "X-NCP-APIGW-API-KEY-ID": options.clientId,
        "X-NCP-APIGW-API-KEY": options.clientSecret,
      },
    },
    {
      url: "https://openapi.naver.com/v1/datalab/search",
      headers: {
        "Content-Type": "application/json",
        "X-Naver-Client-Id": options.clientId,
        "X-Naver-Client-Secret": options.clientSecret,
      },
    },
  ] as const;

  let lastError = "검색어 트렌드 API 호출에 실패했습니다.";

  for (const endpoint of endpoints) {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: endpoint.headers,
      body,
      cache: "no-store",
    });
    const payload = (await response.json().catch(() => ({}))) as TrendResponse;

    if (response.ok && Array.isArray(payload.results)) {
      return payload;
    }

    lastError =
      payload.errorMessage ||
      payload.message ||
      `검색어 트렌드 API 오류 (${response.status}${payload.errorCode ? `/${payload.errorCode}` : ""})`;
  }

  throw new Error(lastError);
}

const resultCache = new Map<
  string,
  { expiresAt: number; value: KeywordRank[] }
>();
const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * 검색어 트렌드 API는 한 요청에 최대 5개 그룹만 비교 가능하고,
 * 비율은 요청 안에서만 상대적입니다.
 * 공통 기준어(anchor)를 매 배치에 넣어 점수를 정규화한 뒤 Top N을 만듭니다.
 */
export async function rankKeywordsBySearchTrend(options: {
  keywords: string[];
  startDate: string;
  endDate: string;
  clientId: string;
  clientSecret: string;
  device?: "pc" | "mo";
  topN?: number;
  scoreMode?: ScoreMode;
  cacheKey?: string;
}): Promise<KeywordRank[]> {
  const cacheKey = options.cacheKey;
  if (cacheKey) {
    const cached = resultCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }
  }

  const unique = Array.from(
    new Set(options.keywords.map((word) => word.trim()).filter(Boolean)),
  );
  if (unique.length === 0) return [];

  const scoreMode = options.scoreMode ?? "average";
  const anchor = unique[0];
  const others = unique.slice(1);
  const scores = new Map<string, number>();
  scores.set(anchor, 100);

  const batches = chunk(others, 4);
  const safeBatches = batches.length ? batches : [[] as string[]];

  await mapPool(safeBatches, 2, async (batch) => {
    const groupNames = [anchor, ...batch];
    const payload = await postSearchTrend({
      clientId: options.clientId,
      clientSecret: options.clientSecret,
      startDate: options.startDate,
      endDate: options.endDate,
      device: options.device,
      keywordGroups: groupNames.map((name) => ({
        groupName: name,
        keywords: [name],
      })),
    });

    const byTitle = new Map(
      (payload.results ?? []).map((row) => [row.title, row]),
    );
    const anchorRow = byTitle.get(anchor);
    const anchorScore = Math.max(pickScore(anchorRow?.data, scoreMode), 0.0001);

    for (const name of groupNames) {
      const row = byTitle.get(name);
      const raw = pickScore(row?.data, scoreMode);
      const normalized = (raw / anchorScore) * 100;
      const prev = scores.get(name);
      scores.set(name, prev == null ? normalized : Math.max(prev, normalized));
    }
  });

  const ranked = Array.from(scores.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, options.topN ?? 100)
    .map(([keyword, ratio], index) => ({
      rank: index + 1,
      keyword,
      ratio: Math.round(ratio * 10) / 10,
    }));

  if (cacheKey) {
    resultCache.set(cacheKey, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value: ranked,
    });
  }

  return ranked;
}

export function hasSearchTrendCredentials() {
  return Boolean(
    process.env.NAVER_CLIENT_ID?.trim() &&
      process.env.NAVER_CLIENT_SECRET?.trim(),
  );
}
