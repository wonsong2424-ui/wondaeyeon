-- ============================================================
-- 으뜸회 회비관리 · Supabase 스키마
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 실행하세요.
-- ============================================================

create table if not exists members (
  id                 bigint primary key,
  name               text not null,
  kakao_name         text not null default '',
  phone              text not null default '',
  role               text not null default 'member',
  spouse_name        text not null default '',
  spouse_kakao_name  text not null default '',
  member_count       int  not null default 1,
  created_at         timestamptz not null default now()
);

create table if not exists rounds (
  id          text primary key,           -- '2026-07' 형식
  label       text not null,
  fee         int  not null default 10000,
  status      text not null default 'open',
  created_at  timestamptz not null default now()
);

create table if not exists payments (
  round_id        text   not null references rounds(id) on delete cascade,
  member_id       bigint not null references members(id) on delete cascade,
  paid            boolean not null default false,
  paid_at         text,
  memo            text not null default '',
  source          text not null default '',
  transaction_id  text,
  prepaid         boolean not null default false,
  months_paid     int not null default 1,
  updated_at      timestamptz not null default now(),
  primary key (round_id, member_id)
);

create table if not exists bank_transactions (
  id                 text primary key,
  depositor          text not null,
  amount             int  not null,
  date               text not null,
  raw                text not null default '',
  matched_member_id  bigint references members(id) on delete set null,
  created_at         timestamptz not null default now()
);

create table if not exists withdrawals (
  id             text primary key,
  title          text not null,
  amount         int  not null,
  date           text not null,
  memo           text not null default '',
  balance_after  int,
  created_at     timestamptz not null default now()
);

create table if not exists notification_logs (
  id           text primary key,
  round_id     text,
  member_id    bigint,
  member_name  text,
  kakao_name   text,
  message      text,
  status       text,
  created_at   timestamptz not null default now()
);

create index if not exists payments_round_idx on payments (round_id);
create index if not exists bank_tx_date_idx    on bank_transactions (date desc);

-- ============================================================
-- RLS: anon 키는 읽기만. 쓰기는 정책이 아예 없으므로 전부 거부됩니다.
-- service role 키는 RLS를 우회하므로 /api/admin 에서만 쓰기가 됩니다.
-- ============================================================

alter table members            enable row level security;
alter table rounds             enable row level security;
alter table payments           enable row level security;
alter table bank_transactions  enable row level security;
alter table withdrawals        enable row level security;
alter table notification_logs  enable row level security;

drop policy if exists "read members"    on members;
drop policy if exists "read rounds"     on rounds;
drop policy if exists "read payments"   on payments;
drop policy if exists "read bank_tx"    on bank_transactions;
drop policy if exists "read withdrawals" on withdrawals;

create policy "read members"     on members            for select to anon, authenticated using (true);
create policy "read rounds"      on rounds             for select to anon, authenticated using (true);
create policy "read payments"    on payments           for select to anon, authenticated using (true);
create policy "read bank_tx"     on bank_transactions  for select to anon, authenticated using (true);
create policy "read withdrawals" on withdrawals        for select to anon, authenticated using (true);

-- 관리자 화면이 알림 로그를 읽으므로 select 는 열어둡니다.
-- (미납 여부는 payments 로도 보이니 추가 노출은 없습니다.)
drop policy if exists "read logs" on notification_logs;
create policy "read logs" on notification_logs for select to anon, authenticated using (true);
