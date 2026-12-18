import { getIdentity } from "../../cursor/identity";

type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

const WINDOW_MS = 60_000;
/** Top 100·인구통계 조회는 업스트림 호출이 많아 분당 요청을 낮게 유지 */
const MAX_REQUESTS = 12;

function normalizeIp(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  // strip IPv6 brackets / ports like 1.2.3.4:5678
  const withoutBrackets = trimmed.replace(/^\[([^\]]+)\](?::\d+)?$/, "$1");
  const withoutPort =
    withoutBrackets.includes(":") && withoutBrackets.match(/^\d+\.\d+\.\d+\.\d+:\d+$/)
      ? withoutBrackets.replace(/:\d+$/, "")
      : withoutBrackets;
  return withoutPort || null;
}

/**
 * 클라이언트가 조작할 수 있는 X-Forwarded-For 앞단 값은 쓰지 않습니다.
 * 플랫폼이 붙인 마지막 hop / x-real-ip 를 우선합니다.
 */
function edgeClientIp(request: Request): string | null {
  const realIp = normalizeIp(request.headers.get("x-real-ip"));
  if (realIp) return realIp;

  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) {
    const parts = vercel.split(",").map((part) => normalizeIp(part)).filter(Boolean);
    if (parts.length) return parts[parts.length - 1] as string;
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => normalizeIp(part)).filter(Boolean);
    // 신뢰 프록시가 뒤에 실제 클라이언트 IP를 append 한다고 가정 → 마지막 값 사용
    if (parts.length) return parts[parts.length - 1] as string;
  }

  return null;
}

async function clientKey(request: Request): Promise<string> {
  const identity = await getIdentity(request);
  if (identity.verified && identity.sub) {
    return `user:${identity.sub}`;
  }

  const ip = edgeClientIp(request);
  if (ip) return `ip:${ip}`;

  // 식별 불가 요청은 공통 버킷으로 더 엄격히 제한
  return "anon:shared";
}

/** Sliding window. Prefer signed viewer id, else edge IP (not client-spoofable prefix). */
export async function takeRateLimit(request: Request): Promise<{
  ok: boolean;
  retryAfterSec?: number;
}> {
  const key = await clientKey(request);
  const maxRequests = key.startsWith("anon:") ? 6 : MAX_REQUESTS;
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }

  if (existing.count >= maxRequests) {
    return {
      ok: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { ok: true };
}
