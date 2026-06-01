// testy → feederweb 진입 시 어트리뷰션 캡처/저장.
// 계약: FEEDER_INTEGRATION.md §1 (utm_source/medium/campaign · test · type)
// 랜딩에서 쿼리 파라미터를 읽어 localStorage + 쿠키에 저장하고,
// 스토어 배지에서 Android install referrer로 패스스루한다.

export const ATTRIBUTION_KEY = 'feeder_attribution';
const COOKIE_NAME = 'feeder_attr';
const MAX_AGE_DAYS = 30;

// 계약상 캡처 대상 파라미터(순서 = referrer 직렬화 순서).
const PARAM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'test',
  'type',
] as const;

export type AttributionParam = (typeof PARAM_KEYS)[number];

export type Attribution = Partial<Record<AttributionParam, string>> & {
  // 최초 랜딩 시각(ms). 어트리뷰션 신선도 판단/디버깅용.
  landed_at?: number;
};

/** URLSearchParams/문자열에서 계약 파라미터만 추출. 하나도 없으면 null. */
export function parseAttribution(
  search: URLSearchParams | string,
): Attribution | null {
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search;
  const attr: Attribution = {};
  for (const key of PARAM_KEYS) {
    const value = params.get(key);
    if (value) attr[key] = value;
  }
  return Object.keys(attr).length > 0 ? attr : null;
}

/**
 * 진입 시 호출. 쿼리에 어트리뷰션이 있으면 저장한다.
 * 후속 방문이 utm 없이 들어와도 기존 값을 덮어쓰지 않도록,
 * 새 어트리뷰션이 있을 때만 갱신한다(last-touch with attribution wins).
 */
export function captureAttribution(
  search: URLSearchParams | string,
): Attribution | null {
  if (typeof window === 'undefined') return null;
  const attr = parseAttribution(search);
  if (!attr) return getAttribution();

  attr.landed_at = Date.now();
  const serialized = JSON.stringify(attr);
  try {
    window.localStorage.setItem(ATTRIBUTION_KEY, serialized);
  } catch {
    // 사생활 보호 모드 등 — 쿠키로 폴백.
  }
  const maxAge = MAX_AGE_DAYS * 24 * 60 * 60;
  document.cookie =
    `${COOKIE_NAME}=${encodeURIComponent(serialized)};` +
    `path=/;max-age=${maxAge};samesite=lax`;
  return attr;
}

/** 저장된 어트리뷰션 조회(localStorage 우선, 쿠키 폴백). */
export function getAttribution(): Attribution | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ATTRIBUTION_KEY);
    if (raw) return JSON.parse(raw) as Attribution;
  } catch {
    // ignore
  }
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]*)`),
  );
  if (match) {
    try {
      return JSON.parse(decodeURIComponent(match[1])) as Attribution;
    } catch {
      // ignore
    }
  }
  return null;
}

/**
 * Google Play install referrer 문자열(디코딩 형태)을 만든다.
 * 앱은 Play Install Referrer API로 `utm_source=testy&...` 형태로 수신한다.
 * landed_at 등 내부 필드는 제외하고 계약 파라미터만 싣는다.
 */
export function buildPlayReferrer(attr: Attribution | null): string {
  if (!attr) return '';
  const parts: string[] = [];
  for (const key of PARAM_KEYS) {
    const value = attr[key];
    if (value) parts.push(`${key}=${value}`);
  }
  return parts.join('&');
}

/**
 * Android 스토어 URL에 `&referrer=<URL-encoded>`를 부착.
 * 어트리뷰션이 없으면 원본 URL 그대로 반환.
 */
export function withPlayReferrer(
  androidUrl: string,
  attr: Attribution | null,
): string {
  const referrer = buildPlayReferrer(attr);
  if (!referrer) return androidUrl;
  const sep = androidUrl.includes('?') ? '&' : '?';
  return `${androidUrl}${sep}referrer=${encodeURIComponent(referrer)}`;
}
