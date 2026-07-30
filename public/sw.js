/**
 * 최소 서비스워커.
 *
 * 목적 두 가지:
 *  1) 안드로이드 Chrome의 "앱 설치" 배너 조건 충족
 *  2) 앱 셸 캐시 → 지하철 등 네트워크가 끊긴 곳에서도 앱이 뜨게
 *
 * 회비 데이터는 캐시하지 않습니다. 오래된 납부 현황을 최신처럼 보여주면
 * 안 되니까, 데이터는 항상 네트워크에서 받고 실패하면 앱이 알려줍니다.
 */

const CACHE = "eutteumhoe-shell-v1";
const SHELL = ["/", "/index.html", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // API와 Supabase 응답은 절대 캐시하지 않습니다.
  if (url.pathname.startsWith("/api/")) return;

  // 페이지 요청: 네트워크 우선, 끊기면 캐시된 셸로 폴백
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match("/index.html")));
    return;
  }

  // 정적 자원: 캐시 우선
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
