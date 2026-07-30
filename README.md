# 으뜸회 회비관리

20명이 각자 폰 홈화면에 깔아서 쓰는 회비 앱. APK 대신 PWA로 배포합니다.

## 왜 APK가 아닌지

| | PWA (이 방식) | APK |
|---|---|---|
| 설치 | 카톡 링크 탭 → "홈 화면에 추가" | 파일 전송 → "알 수 없는 앱 설치 허용" → Play Protect 경고 무시 |
| 업데이트 | `git push` 하면 전원 자동 반영 | 20명에게 새 APK 재배포 |
| 아이콘·전체화면 | 됨 (주소창 안 보임) | 됨 |
| iPhone 쓰는 회원 | 됨 | 안 됨 |

## 권한 구조

```
회원 폰 ──(anon 키, 읽기만)──────────────→ Supabase
                                            ↑
총무 폰 ──(PIN)──→ /api/admin ──(service role)┘
                   Vercel 서버
```

- 회원은 `anon` 키로 **읽기만** 됩니다. RLS에 `select` 정책만 있고 쓰기 정책이 없어서, 링크를 아는 사람이 개발자도구를 열어도 데이터를 고칠 수 없습니다.
- 총무의 PIN은 **클라이언트 코드에 없습니다.** 입력한 PIN을 서버로 보내 서버가 매번 검증합니다. `VITE_ADMIN_PIN` 방식은 빌드 시 번들에 그대로 박혀 노출되므로 쓰지 않았습니다.
- `SUPABASE_SERVICE_ROLE_KEY`는 `api/admin.js`에서만 쓰이고, 이 파일은 Vercel 서버에서만 실행됩니다.

## 배포 순서

### 1. Supabase

1. [supabase.com](https://supabase.com) 프로젝트 생성 (무료 티어로 충분)
2. SQL Editor에서 `supabase/schema.sql` 실행
3. SQL Editor에서 `supabase/seed.sql` 실행 (기존 회원 17명 등록)
4. Settings → API 에서 세 값 복사
   - Project URL
   - `anon` public 키
   - `service_role` 키 ← **절대 클라이언트에 넣지 말 것**

### 2. Vercel

GitHub에 올린 뒤 Vercel에서 import. 환경변수 5개를 넣습니다:

| 이름 | 값 | 노출 |
|---|---|---|
| `VITE_SUPABASE_URL` | Project URL | 클라이언트에 노출됨 (정상) |
| `VITE_SUPABASE_ANON_KEY` | anon 키 | 클라이언트에 노출됨 (정상) |
| `ADMIN_PIN` | 총무용 비밀번호 | 서버 전용 |
| `SUPABASE_URL` | Project URL | 서버 전용 |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role 키 | 서버 전용 |

`ADMIN_PIN`은 4자리 숫자보다 **긴 문자열**을 쓰세요. 서버가 검증하니 무한 대입 시도를 막을 장치가 없습니다(20명 규모라 실질 위험은 낮지만, 짧게 둘 이유도 없습니다).

### 3. 회원에게 배포

카톡방에 링크 하나 던지고 안내:

- **안드로이드**: 링크 탭 → 하단에 뜨는 "앱 설치" 또는 우측 상단 ⋮ → "홈 화면에 추가"
- **아이폰**: 링크 탭 → 하단 공유 버튼 → "홈 화면에 추가"

## 로컬 개발

```bash
npm install
cp .env.example .env.local   # 값 채우기
npm run dev
```

`vite dev`는 `/api/admin`을 서빙하지 않으므로 관리자 쓰기를 로컬에서 테스트하려면:

```bash
npm i -g vercel
vercel dev
```

## 알아둘 것

- **쓰기 실패는 alert으로 알립니다.** 총무가 체크했는데 조용히 저장 안 되는 게 최악이라, 실패 시 명시적으로 띄우고 새로고침을 권합니다.
- **관리자 로그인은 `sessionStorage`** 기반입니다. 앱을 완전히 닫으면 다시 로그인해야 합니다. 총무만 해당되고, 회원은 로그인 자체가 필요 없습니다.
- **오프라인**: 서비스워커가 앱 셸만 캐시합니다. 회비 데이터는 캐시하지 않습니다 — 지난달 현황을 이번달인 것처럼 보여주면 안 되니까요.
- **번들 549KB** 중 상당 부분이 framer-motion인데 실제로는 5곳에서만 씁니다. 용량이 신경 쓰이면 CSS transition으로 바꿔서 130KB 정도 줄일 수 있습니다.
- `sw.js`는 `vercel.json`에서 캐시를 끄도록 해뒀습니다. 안 하면 서비스워커 갱신이 안 먹습니다.

## 파일 구조

```
api/admin.js              PIN 검증 + 쓰기 (서버 전용, service role 키)
src/App.jsx               기존 앱. 데이터 레이어만 교체됨
src/lib/supabase.js       읽기 전용 클라이언트
src/lib/adminApi.js       쓰기 요청 래퍼
src/components/ui/        card / button / input
supabase/schema.sql       테이블 + RLS 정책
supabase/seed.sql         회원 17명 초기 데이터
public/manifest.webmanifest, public/sw.js, public/icon-*.png
```
