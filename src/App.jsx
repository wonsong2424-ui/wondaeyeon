import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  Download,
  History,
  Lock,
  LogIn,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase, USE_SUPABASE } from "@/lib/supabase";
import { adminCall, clearAdminPin, hasAdminPin, verifyAndSaveAdminPin } from "@/lib/adminApi";

/**
 * 으뜸회 회비관리 앱 배포용 버전
 *
 * 적용 내용
 * 1. Vercel 링크 배포 가능 웹앱 구조
 * 2. Supabase 환경변수 연결 구조
 * 3. 관리자 PIN 환경변수 분리
 * 4. localStorage 백업 모드 유지
 * 5. 카카오톡 단톡방/카카오뱅크 API 연동 준비 구조
 *
 * Vercel 환경변수
 *
 * 클라이언트에 노출됨 (읽기 전용)
 * - VITE_SUPABASE_URL
 * - VITE_SUPABASE_ANON_KEY
 *
 * 서버 전용. VITE_ 접두사를 붙이면 노출되므로 절대 붙이지 말 것
 * - ADMIN_PIN
 * - SUPABASE_URL
 * - SUPABASE_SERVICE_ROLE_KEY
 *
 * 권한 구조
 * - 회원(anon 키): RLS select 정책으로 읽기만 가능
 * - 총무: PIN을 /api/admin 으로 보내 서버가 매번 검증한 뒤 service role 키로 쓰기
 */

const MONTHLY_FEE = 10000;
const ACCOUNT_NUMBER = "3333347271109";
const ACCOUNT_OWNER = "원 연";
const MEETING_START_DATE = "2025-08-04";
const CURRENT_ACCOUNT_BALANCE = 1881623;
const LAST_CONFIRMED_MONTH_ID = "2026-05";
const AUTO_CREATE_NEXT_ROUND = true;
const STORAGE_KEY = "eutteumhoe_fee_app_live_v10_june_empty_round";

// 설정은 src/lib/supabase.js 와 서버(api/admin.js)로 옮겼습니다.
// 관리자 PIN은 더 이상 클라이언트에 존재하지 않습니다. (번들에서 노출되므로)

// 읽기 전용 클라이언트를 그대로 반환하는 얇은 래퍼입니다.
async function initSupabaseClient() {
  return supabase;
}

const defaultMembers = [
  { id: 1, name: "이양구", kakaoName: "이양구", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 2, name: "원연", kakaoName: "원연", role: "member", phone: "", spouseName: "배우자", spouseKakaoName: "원연(부부)", memberCount: 2 },
  { id: 3, name: "원천연", kakaoName: "원천연", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 4, name: "이미희", kakaoName: "이미희", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 5, name: "김은주", kakaoName: "김은주", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 6, name: "전철웅", kakaoName: "전철웅", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 7, name: "전길웅", kakaoName: "전길웅", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 8, name: "원은숙", kakaoName: "원은숙", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 9, name: "원은영", kakaoName: "원은영", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 10, name: "원대연", kakaoName: "원대연", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 11, name: "홍정해", kakaoName: "홍정해", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 12, name: "이환수", kakaoName: "이환수", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 13, name: "이초롱", kakaoName: "이초롱", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 14, name: "원은심", kakaoName: "원은심", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 15, name: "강래형", kakaoName: "강래형", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 16, name: "원은미", kakaoName: "원은미", role: "member", phone: "", spouseName: "", spouseKakaoName: "", memberCount: 1 },
  { id: 17, name: "원은영2인", kakaoName: "원은영2인", role: "member", phone: "", spouseName: "배우자", spouseKakaoName: "원은영2인", memberCount: 2 },
];

const defaultRounds = makeDefaultRounds();

function makeDefaultRounds() {
  return makeRoundsBetween("2025-08", getCurrentMonthId());
}

function getCurrentMonthId() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function makeRoundsBetween(startMonthId, endMonthId) {
  const rounds = [];
  const [startYear, startMonth] = startMonthId.split("-").map(Number);
  const [endYear, endMonth] = endMonthId.split("-").map(Number);
  const start = new Date(startYear, startMonth - 1, 1);
  const end = new Date(endYear, endMonth - 1, 1);
  let index = 1;

  for (let d = new Date(start); d <= end; d.setMonth(d.getMonth() + 1)) {
    const id = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    rounds.push({
      id,
      label: `${d.getFullYear()}년 ${d.getMonth() + 1}월 · ${index}회차`,
      fee: MONTHLY_FEE,
      status: "open",
    });
    index += 1;
  }

  return rounds;
}

function makeRoundById(monthId) {
  const [year, month] = monthId.split("-").map(Number);
  const startNumber = monthToNumber("2025-08");
  const roundNumber = monthToNumber(monthId) - startNumber + 1;
  return {
    id: monthId,
    label: `${year}년 ${month}월 · ${roundNumber}회차`,
    fee: MONTHLY_FEE,
    status: "open",
  };
}

function cleanRounds(rounds) {
  const unique = new Map();

  (rounds || []).forEach((round) => {
    if (!round?.id) return;
    if (round.id < "2025-08") return;
    unique.set(round.id, {
      ...makeRoundById(round.id),
      ...round,
    });
  });

  const cleaned = Array.from(unique.values()).sort((a, b) => a.id.localeCompare(b.id));
  return cleaned.length ? cleaned : defaultRounds;
}

const defaultPayments = {};

const kakaoRoomMembers = defaultMembers;

const sampleWithdrawals = [
  {
    id: "wd-2025-08-14-safebox",
    title: "세이프박스",
    amount: 1000000,
    date: "2025-08-14",
    memo: "모임통장 출금 · 잔액 430,000원",
    balanceAfter: 430000,
  },
  {
    id: "wd-2025-08-14-return-woneunsuk",
    title: "과입금 리턴-원은숙",
    amount: 50000,
    date: "2025-08-14",
    memo: "과입금 반환 · 잔액 380,000원",
    balanceAfter: 380000,
  },
  {
    id: "wd-2025-08-25-safebox",
    title: "세이프박스",
    amount: 399656,
    date: "2025-08-25",
    memo: "모임통장 출금 · 잔액 10,386원",
    balanceAfter: 10386,
  },
  {
    id: "wd-2026-05-06-flower-wonchungyeon",
    title: "근조화환_원충연",
    amount: 100000,
    date: "2026-05-06",
    memo: "모임통장 출금 · 잔액 2,011,495원",
    balanceAfter: 2011495,
  },
  {
    id: "wd-2026-05-06-condolence-woneunsuk",
    title: "원은숙_부의금",
    amount: 200000,
    date: "2026-05-06",
    memo: "모임통장 출금 · 잔액 1,811,495원",
    balanceAfter: 1811495,
  },
];

const sampleBankTransactions = [
  { id: "tx-2025-08-05-1", depositor: "이양구", amount: 120000, date: "2025-08-05", raw: "이양구 120000원 입금" },
  { id: "tx-2025-08-05-2", depositor: "원연(부부)", amount: 120000, date: "2025-08-05", raw: "원연(부부) 120000원 입금" },
  { id: "tx-2025-08-05-3", depositor: "원천연", amount: 100000, date: "2025-08-05", raw: "원천연 100000원 입금" },
  { id: "tx-2025-08-05-4", depositor: "이미희", amount: 100000, date: "2025-08-05", raw: "이미희 회비 100000원 입금" },
  { id: "tx-2025-08-05-5", depositor: "김은주", amount: 200000, date: "2025-08-05", raw: "김은주 12월분까지 200000원 입금" },
  { id: "tx-2025-08-05-6", depositor: "전철웅", amount: 60000, date: "2025-08-05", raw: "전철웅 회비 60000원 입금" },
  { id: "tx-2025-08-05-7", depositor: "전길웅", amount: 100000, date: "2025-08-05", raw: "전길웅 회비 100000원 입금" },
  { id: "tx-2025-08-05-8", depositor: "원은숙", amount: 50000, date: "2025-08-05", raw: "원은숙 회비 50000원 입금" },
  { id: "tx-2025-08-05-9", depositor: "원은영", amount: 120000, date: "2025-08-05", raw: "원은영 회비 120000원 입금" },
  { id: "tx-2025-08-05-10", depositor: "원대연", amount: 120000, date: "2025-08-05", raw: "원대연 회비 120000원 입금" },
  { id: "tx-2025-09-02-1", depositor: "원은심", amount: 140000, date: "2025-09-02", raw: "원은심 140000원 입금" },
  { id: "tx-2025-10-10-1", depositor: "이미희", amount: 60000, date: "2025-10-10", raw: "이미희 60000원 입금" },
  { id: "tx-2026-02-04-1", depositor: "강래형", amount: 100000, date: "2026-02-04", raw: "강래형 100000원 입금" },
  { id: "tx-2026-02-04-2", depositor: "이환수", amount: 40000, date: "2026-02-04", raw: "이환수 40000원 입금" },
  { id: "tx-2026-02-11-1", depositor: "이초롱", amount: 60000, date: "2026-02-11", raw: "이초롱 60000원 입금" },
  { id: "tx-2026-03-17-1", depositor: "홍정해", amount: 20000, date: "2026-03-17", raw: "홍정해 20000원 입금" },
  { id: "tx-2026-04-12-1", depositor: "원연", amount: 40000, date: "2026-04-12", raw: "03,04_원연 40000원 입금" },
  { id: "tx-2026-04-25-1", depositor: "원은미", amount: 40000, date: "2026-04-25", raw: "원은미3,4 40000원 입금" },
  { id: "tx-2026-04-27-1", depositor: "원은영2인", amount: 20000, date: "2026-04-27", raw: "원은영2인 20000원 입금" },
  { id: "tx-2026-05-01-1", depositor: "원대연", amount: 20000, date: "2026-05-01", raw: "원대연 20000원 입금" },
  { id: "tx-2026-05-02-1", depositor: "원은미", amount: 20000, date: "2026-05-02", raw: "원은미5 20000원 입금" },
  { id: "tx-2026-05-05-1", depositor: "원천연", amount: 20000, date: "2026-05-05", raw: "원천연 20000원 입금" },
  { id: "tx-2026-05-06-1", depositor: "회비", amount: 20000, date: "2026-05-06", raw: "회비 20000원 입금" },
  { id: "tx-2026-05-13-1", depositor: "원연", amount: 20000, date: "2026-05-13", raw: "원연_05월 20000원 입금" },
  { id: "tx-2026-05-18-1", depositor: "홍정해", amount: 20000, date: "2026-05-18", raw: "홍정해 20000원 입금" },
  { id: "tx-2026-05-22-1", depositor: "원은숙", amount: 10000, date: "2026-05-22", raw: "원은숙 10000원 입금" }
];

function formatWon(value) {
  return Number(value || 0).toLocaleString("ko-KR") + "원";
}

function normalizeName(value) {
  return String(value || "")
    .replaceAll(" ", "")
    .replaceAll("-", "")
    .replaceAll(".", "")
    .replaceAll("010", "")
    .toLowerCase();
}

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function getMonthIdFromDate(dateString) {
  return String(dateString || "").slice(0, 7);
}

function monthToNumber(roundId) {
  const [year, month] = String(roundId || "").split("-").map(Number);
  return year * 12 + month;
}

function getMemberCount(member) {
  return Number(member?.memberCount || (member?.spouseName || member?.spouseKakaoName ? 2 : 1));
}

function getMonthlyDue(member) {
  return MONTHLY_FEE * getMemberCount(member);
}

function getMemberSearchText(member) {
  return [member.name, member.kakaoName, member.phone, member.spouseName, member.spouseKakaoName]
    .map(normalizeName)
    .filter(Boolean);
}

function findMemberByDepositor(members, depositor) {
  const txName = normalizeName(depositor);
  if (!txName) return null;

  return members.find((m) => {
    const names = getMemberSearchText(m);
    return names.some((name) => txName === name || txName.includes(name) || name.includes(txName));
  }) || null;
}

function isLikelyAutoTransfer(member, transactions) {
  const memberTxs = transactions
    .filter((tx) => findMemberByDepositor([member], tx.depositor) && Number(tx.amount) === getMonthlyDue(member))
    .map((tx) => ({ ...tx, day: Number(String(tx.date).slice(8, 10)) }))
    .filter((tx) => tx.day);

  if (memberTxs.length < 2) return false;

  for (let i = 0; i < memberTxs.length; i += 1) {
    for (let j = i + 1; j < memberTxs.length; j += 1) {
      const a = memberTxs[i];
      const b = memberTxs[j];
      const monthGap = Math.abs(monthToNumber(getMonthIdFromDate(a.date)) - monthToNumber(getMonthIdFromDate(b.date)));
      const dayGap = Math.abs(a.day - b.day);
      if (monthGap >= 1 && dayGap <= 2) return true;
    }
  }
  return false;
}

function ensureFutureRounds(rounds, startRoundId, neededCount) {
  const nextRounds = [...rounds];
  let currentId = startRoundId;

  while (true) {
    const currentIndex = nextRounds.findIndex((r) => r.id === currentId);
    const remaining = currentIndex >= 0 ? nextRounds.length - currentIndex : 0;
    if (remaining >= neededCount) break;

    const lastRound = nextRounds[nextRounds.length - 1];
    const [year, month] = lastRound.id.split("-").map(Number);
    const nextDate = new Date(year, month, 1);
    const nextId = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, "0")}`;
    if (nextRounds.some((r) => r.id === nextId)) break;

    nextRounds.push({
      id: nextId,
      label: `${nextDate.getFullYear()}년 ${nextDate.getMonth() + 1}월 · ${nextRounds.length + 1}회차`,
      fee: MONTHLY_FEE,
      status: "open",
    });
  }

  return nextRounds;
}

function addMonthsToMonthId(monthId, add) {
  const [year, month] = String(monthId).split("-").map(Number);
  const date = new Date(year, month - 1 + add, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getRecentMonthIds(monthCount) {
  const now = new Date();
  const count = Math.max(1, Number(monthCount || 1));
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  });
}

function makeRoundsForMonths(monthIds, existingRounds = []) {
  const merged = cleanRounds(existingRounds);
  const byId = new Map(merged.map((round) => [round.id, round]));

  monthIds.forEach((monthId) => {
    if (!monthId || monthId < "2025-08") return;
    if (!byId.has(monthId)) byId.set(monthId, makeRoundById(monthId));
  });

  return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
}

function getTransactionsByMonths(transactions, monthIds) {
  const monthSet = new Set(monthIds);
  return transactions.filter((tx) => monthSet.has(getMonthIdFromDate(tx.date)));
}

function getTargetStartMonthFromTransaction(tx) {
  const raw = String(tx.raw || tx.depositor || "");
  const txDate = String(tx.date || "");
  const txMonth = getMonthIdFromDate(txDate);
  const parts = txDate.split("-").map(Number);
  const year = parts[0];
  const day = parts[2];

  for (let m = 1; m <= 12; m += 1) {
    const a = `${m}월`;
    const b = `${String(m).padStart(2, "0")}월`;
    if (raw.includes(a) || raw.includes(b)) {
      return `${year}-${String(m).padStart(2, "0")}`;
    }
  }

  const compact = normalizeName(raw);
  const monthTail = compact.match(/([1-9]|1[0-2])$/);
  if (monthTail) {
    return `${year}-${String(Number(monthTail[1])).padStart(2, "0")}`;
  }

  if (day >= 25) return addMonthsToMonthId(txMonth, 1);
  return txMonth;
}

function mockFetchKakaoRoomMembers() {
  return kakaoRoomMembers;
}

function mockFetchKakaoBankTransactions(monthCount) {
  const monthIds = getRecentMonthIds(monthCount);
  const filtered = getTransactionsByMonths(sampleBankTransactions, monthIds);
  return filtered.length ? filtered : sampleBankTransactions;
}

function getAccountBalanceFromTransactions(transactions) {
  return transactions.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
}

function hashString(value) {
  let hash = 0;
  const text = String(value || "");
  for (let i = 0; i < text.length; i += 1) {
    hash = ((hash << 5) - hash) + text.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

function parseKakaoBankNotification(text, fallbackDate = todayString()) {
  const raw = String(text || "").trim();
  if (!raw) return null;

  const compact = raw.replace(/\s+/g, " ");
  const amountMatch = compact.match(/([0-9,]+)\s*원/);
  const amount = amountMatch ? Number(amountMatch[1].replaceAll(",", "")) : 0;
  const isDeposit = ["입금", "받았", "들어왔", "입금되었습니다", "입금됐"].some((keyword) => compact.includes(keyword));
  if (!amount || !isDeposit) return null;

  let depositor = "";
  const patterns = [
    /입금자[:\s]+([^\s,]+)/,
    /보낸사람[:\s]+([^\s,]+)/,
    /([^\s,]+)님이\s*[0-9,]+\s*원/,
    /([^\s,]+)\s*[0-9,]+\s*원\s*입금/,
    /입금\s*([^\s,]+)/,
  ];

  for (const pattern of patterns) {
    const match = compact.match(pattern);
    if (match?.[1]) {
      depositor = match[1].replace(/[님께서]/g, "").trim();
      break;
    }
  }

  if (!depositor) {
    const beforeAmount = compact.slice(0, amountMatch?.index || 0).trim().split(" ").filter(Boolean);
    depositor = beforeAmount[beforeAmount.length - 1] || "입금자확인필요";
  }

  const dateMatch = compact.match(/(20\d{2})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})/);
  const date = dateMatch
    ? `${dateMatch[1]}-${String(dateMatch[2]).padStart(2, "0")}-${String(dateMatch[3]).padStart(2, "0")}`
    : fallbackDate;

  return {
    id: `kb-${date}-${normalizeName(depositor)}-${amount}-${Math.abs(hashString(raw))}`,
    depositor,
    amount,
    date,
    raw,
  };
}

function loadInitialData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const cleanedRounds = cleanRounds(parsed.rounds);
      const hasBadRounds = JSON.stringify(cleanedRounds.map((r) => r.id)) !== JSON.stringify((parsed.rounds || []).map((r) => r.id));
      if (!hasBadRounds) return { ...parsed, rounds: cleanedRounds };
    }
  } catch (error) {
    console.warn("localStorage load failed", error);
  }
  return getDefaultData();
}

function getDefaultData() {
  return {
    members: defaultMembers,
    rounds: defaultRounds,
    payments: defaultPayments,
    bankTransactions: sampleBankTransactions,
    accountBalance: CURRENT_ACCOUNT_BALANCE,
    lastSyncedAt: "",
    syncMonths: 10,
    notificationLogs: [],
    withdrawals: sampleWithdrawals,
  };
}

async function loadDataFromSupabase() {
  const client = await initSupabaseClient();
  if (!client) return null;

  const [membersRes, roundsRes, paymentsRes, txRes, logsRes, wdRes] = await Promise.all([
    client.from("members").select("*").order("created_at", { ascending: true }),
    client.from("rounds").select("*").order("created_at", { ascending: true }),
    client.from("payments").select("*"),
    client.from("bank_transactions").select("*").order("date", { ascending: false }),
    client.from("notification_logs").select("*").order("created_at", { ascending: false }),
    client.from("withdrawals").select("*").order("date", { ascending: false }),
  ]);

  if (membersRes.error || roundsRes.error || paymentsRes.error) {
    console.warn("Supabase load failed", membersRes.error || roundsRes.error || paymentsRes.error);
    return null;
  }

  const members = (membersRes.data || []).map((m) => ({
    id: m.id,
    name: m.name,
    kakaoName: m.kakao_name,
    phone: m.phone || "",
    role: m.role || "member",
    spouseName: m.spouse_name || "",
    spouseKakaoName: m.spouse_kakao_name || "",
    memberCount: m.member_count || 1,
  }));

  const rounds = (roundsRes.data || []).map((r) => ({
    id: r.id,
    label: r.label,
    fee: r.fee,
    status: r.status,
  }));

  const payments = {};
  (paymentsRes.data || []).forEach((p) => {
    if (!payments[p.round_id]) payments[p.round_id] = {};
    payments[p.round_id][p.member_id] = {
      paid: p.paid,
      paidAt: p.paid_at || "",
      memo: p.memo || "",
      source: p.source || "",
      transactionId: p.transaction_id || "",
    };
  });

  const bankTransactions = (txRes.data || []).map((tx) => ({
    id: tx.id,
    depositor: tx.depositor,
    amount: tx.amount,
    date: tx.date,
    raw: tx.raw || "",
  }));

  const notificationLogs = logsRes.data || [];

  const withdrawals = (wdRes.data || []).map((w) => ({
    id: w.id,
    title: w.title,
    amount: w.amount,
    date: w.date,
    memo: w.memo || "",
    balanceAfter: w.balance_after || 0,
  }));

  return {
    members: members.length ? members : defaultMembers,
    rounds: rounds.length ? rounds : defaultRounds,
    payments: Object.keys(payments).length ? payments : defaultPayments,
    bankTransactions: bankTransactions.length ? bankTransactions : sampleBankTransactions,
    accountBalance: Math.max(CURRENT_ACCOUNT_BALANCE, getAccountBalanceFromTransactions(bankTransactions.length ? bankTransactions : sampleBankTransactions)),
    lastSyncedAt: new Date().toISOString(),
    syncMonths: 3,
    notificationLogs,
    withdrawals: withdrawals.length ? withdrawals : sampleWithdrawals,
  };
}

/* ============================================================
 * 쓰기 경로
 *
 * anon 키에는 쓰기 정책이 없으므로 브라우저에서 직접 쓸 수 없습니다.
 * 모든 쓰기는 /api/admin 으로 가고, 서버가 PIN을 검증한 뒤 처리합니다.
 * 호출부가 await 하지 않는 곳이 많아서, 실패는 여기서 잡아 알려줍니다.
 * ============================================================ */

function reportWriteError(what, error) {
  console.error(`[write:${what}]`, error);
  const detail = error?.message ? `\n${error.message}` : "";
  alert(`${what}을 서버에 저장하지 못했습니다.${detail}\n\n새로고침해서 실제 저장 상태를 확인해주세요.`);
}

async function writeToServer(what, action, payload) {
  if (!USE_SUPABASE) return false;
  try {
    await adminCall(action, payload);
    return true;
  } catch (error) {
    reportWriteError(what, error);
    return false;
  }
}

async function upsertPaymentToSupabase(roundId, memberId, payment) {
  return writeToServer("납부 상태", "upsertPayment", { roundId, memberId, payment });
}

async function insertMemberToSupabase(member) {
  return writeToServer("회원 추가", "insertMember", {
    member: { ...member, memberCount: getMemberCount(member) },
  });
}

async function updateMemberToSupabase(member) {
  return writeToServer("회원 수정", "updateMember", {
    member: { ...member, memberCount: getMemberCount(member) },
  });
}

async function deleteMemberFromSupabase(memberId) {
  return writeToServer("회원 삭제", "deleteMember", { memberId });
}

async function insertRoundToSupabase(round) {
  return writeToServer("회차 생성", "insertRound", { round });
}

async function deleteRoundFromSupabase(roundId) {
  return writeToServer("회차 삭제", "deleteRound", { roundId });
}

async function insertNotificationLogsToSupabase(logs) {
  if (!logs?.length) return false;
  return writeToServer("알림 로그", "insertNotificationLogs", { logs });
}

async function upsertBankTransactionToSupabase(tx) {
  return writeToServer("입금 내역", "upsertBankTransaction", { tx });
}

function makeUnpaidMessage(round, fee) {
  return `안녕하세요 🙂 으뜸회 ${round?.label || "이번 회차"} 회비 ${formatWon(fee)}이 아직 확인되지 않았습니다.

입금계좌: 카카오뱅크 ${ACCOUNT_NUMBER}
예금주: ${ACCOUNT_OWNER}
확인 후 입금 부탁드립니다.`;
}

export default function EutteumhoeFeeApp() {
  const [data, setData] = useState(loadInitialData);
  const [selectedRoundId, setSelectedRoundId] = useState(() => getCurrentMonthId());
  const [search, setSearch] = useState("");
  const [newName, setNewName] = useState("");
  const [newKakaoName, setNewKakaoName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newSpouseName, setNewSpouseName] = useState("");
  const [newSpouseKakaoName, setNewSpouseKakaoName] = useState("");
  const [editingMemberId, setEditingMemberId] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", kakaoName: "", phone: "", spouseName: "", spouseKakaoName: "", prepaid: false });
  const [activeTab, setActiveTab] = useState("main");
  const [copied, setCopied] = useState(false);
  const [syncLog, setSyncLog] = useState("아직 동기화 전입니다.");
  const [pin, setPin] = useState("");
  const [isAdmin, setIsAdmin] = useState(() => hasAdminPin());
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [syncMonths, setSyncMonths] = useState(() => data.syncMonths || 10);
  const [isSyncing, setIsSyncing] = useState(false);
  const [notificationText, setNotificationText] = useState("");
  const [parsedPreview, setParsedPreview] = useState(null);
  const [roundCreatedPopup, setRoundCreatedPopup] = useState(false);
  const [roundPopupMessage, setRoundPopupMessage] = useState("");

  const selectedRound = data.rounds.find((r) => r.id === selectedRoundId) || data.rounds.find((r) => r.id === getCurrentMonthId()) || data.rounds[data.rounds.length - 1];
  const roundPayments = data.payments[selectedRound?.id] || {};
  const fee = selectedRound?.fee || MONTHLY_FEE;

  const membersWithStatus = useMemo(() => {
    return data.members.map((member) => ({
      ...member,
      ...(roundPayments[member.id] || { paid: false, paidAt: "", memo: "", source: "" }),
    }));
  }, [data.members, roundPayments]);

  const filteredMembers = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return membersWithStatus;
    return membersWithStatus.filter((m) => `${m.name} ${m.kakaoName} ${m.phone} ${m.spouseName || ""} ${m.spouseKakaoName || ""}`.toLowerCase().includes(keyword));
  }, [membersWithStatus, search]);

  const paidCount = membersWithStatus.filter((m) => m.paid).length;
  const totalHouseCount = membersWithStatus.length;
  const unpaidCount = totalHouseCount - paidCount;
  const totalPeopleCount = membersWithStatus.reduce((sum, m) => sum + getMemberCount(m), 0);
  const collected = membersWithStatus.filter((m) => m.paid).reduce((sum, m) => sum + getMonthlyDue(m), 0);
  const target = membersWithStatus.reduce((sum, m) => sum + getMonthlyDue(m), 0);
  const progress = target ? Math.round((collected / target) * 100) : 0;
  const finalAccountBalance = Math.max(Number(data.accountBalance || 0), getAccountBalanceFromTransactions(data.bankTransactions || []));
  const unpaidMessage = makeUnpaidMessage(selectedRound, fee);

  const selectedWithdrawals = useMemo(() => {
    const list = data.withdrawals || sampleWithdrawals;
    return list.filter((item) => getMonthIdFromDate(item.date) === selectedRound?.id);
  }, [data.withdrawals, selectedRound?.id]);
  const selectedWithdrawalTotal = selectedWithdrawals.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    runFullAutoSync(syncMonths, true);
  }, []);

  useEffect(() => {
    if (!AUTO_CREATE_NEXT_ROUND) return;

    const currentMonthId = getCurrentMonthId();

    setData((prev) => {
      const cleanedRounds = cleanRounds(prev.rounds);
      const hasCurrent = cleanedRounds.some((round) => round.id === currentMonthId);

      if (hasCurrent) {
        setSelectedRoundId(currentMonthId);
        return prev;
      }

      const nextRound = makeRoundById(currentMonthId);

      setSelectedRoundId(currentMonthId);

      return {
        ...prev,
        rounds: cleanRounds([...cleanedRounds, nextRound]),
        payments: {
          ...prev.payments,
          [currentMonthId]: prev.payments[currentMonthId] || {},
        },
      };
    });
  }, []);

  useEffect(() => {
    let mounted = true;
    async function bootSupabase() {
      if (!USE_SUPABASE) return;
      const remoteData = await loadDataFromSupabase();
      if (mounted && remoteData) {
        setData((prev) => ({ ...prev, ...remoteData, withdrawals: remoteData.withdrawals || prev.withdrawals || sampleWithdrawals }));
        if (remoteData.rounds?.length) {
          const currentMonthId = getCurrentMonthId();
          const hasCurrentRound = remoteData.rounds.some((round) => round.id === currentMonthId);
          setSelectedRoundId(hasCurrentRound ? currentMonthId : remoteData.rounds[remoteData.rounds.length - 1].id);
        }
      }
    }
    bootSupabase();
    return () => {
      mounted = false;
    };
  }, []);

  const requireAdmin = () => {
    if (isAdmin) return true;
    alert("관리자 로그인 후 사용할 수 있습니다.");
    setActiveTab("admin");
    return false;
  };

  const loginAdmin = async () => {
    const inputPin = pin.trim();
    if (!inputPin) {
      alert("관리자 PIN을 입력해주세요.");
      return;
    }
    setIsLoggingIn(true);
    try {
      // PIN 검증은 서버에서만 합니다. 클라이언트에는 정답이 없습니다.
      await verifyAndSaveAdminPin(inputPin);
      setIsAdmin(true);
      setPin("");
      setSyncLog("관리자로 로그인했습니다.");
    } catch (error) {
      alert(error?.message || "관리자 PIN이 맞지 않습니다.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const logoutAdmin = () => {
    clearAdminPin();
    setIsAdmin(false);
    setSyncLog("로그아웃했습니다.");
  };

  const applyAutoMatch = (baseData, months) => {
    const recentMonthIds = getRecentMonthIds(months);
    const autoMembers = baseData.members?.length ? baseData.members : mockFetchKakaoRoomMembers();
    const bankTransactions = baseData.bankTransactions?.length ? baseData.bankTransactions : mockFetchKakaoBankTransactions(months);
    const txMonthIds = Array.from(new Set(bankTransactions.map((tx) => getTargetStartMonthFromTransaction(tx)).filter(Boolean)));
    const monthIds = Array.from(new Set(["2025-08", ...recentMonthIds, ...txMonthIds]))
      .filter((monthId) => monthId >= "2025-08")
      .sort();
    const nextRounds = makeRoundsForMonths(monthIds, baseData.rounds || defaultRounds);
    let nextPayments = { ...(baseData.payments || {}) };

    nextRounds.forEach((round) => {
      if (!nextPayments[round.id]) nextPayments[round.id] = {};
    });

    let matched = 0;
    let multiMonthMatched = 0;
    let autoTransferDetected = 0;
    let skippedWrongAmount = 0;
    let unmatched = 0;

    [...bankTransactions].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((tx) => {
      const member = findMemberByDepositor(autoMembers, tx.depositor);
      if (!member) {
        unmatched += 1;
        return;
      }

      const amount = Number(tx.amount || 0);
      const monthlyDue = getMonthlyDue(member);
      if (amount < monthlyDue) {
        skippedWrongAmount += 1;
        return;
      }

      const monthCount = Math.max(1, Math.floor(amount / monthlyDue));
      const targetMonthId = getTargetStartMonthFromTransaction(tx);
      const startIndex = Math.max(nextRounds.findIndex((round) => round.id >= targetMonthId), 0);
      const autoTransfer = isLikelyAutoTransfer(member, bankTransactions);
      if (autoTransfer) autoTransferDetected += 1;

      let applied = 0;
      for (let i = startIndex; i < nextRounds.length && applied < monthCount; i += 1) {
        const round = nextRounds[i];
        if (round.id > LAST_CONFIRMED_MONTH_ID && targetMonthId <= LAST_CONFIRMED_MONTH_ID) break;
        const currentPayment = nextPayments[round.id]?.[member.id];
        if (currentPayment?.paid) continue;

        nextPayments = {
          ...nextPayments,
          [round.id]: {
            ...(nextPayments[round.id] || {}),
            [member.id]: {
              paid: true,
              paidAt: tx.date,
              memo: monthCount > 1 ? `자동갱신: ${tx.depositor} · ${monthCount}개월치 중 ${applied + 1}개월차` : `자동갱신: ${tx.depositor}`,
              source: autoTransfer ? "bank_auto_transfer" : "bank_auto_sync",
              transactionId: tx.id,
              prepaid: monthCount > 1 || round.id > LAST_CONFIRMED_MONTH_ID,
              monthsPaid: monthCount,
            },
          },
        };
        matched += 1;
        applied += 1;
      }
      if (monthCount > 1) multiMonthMatched += 1;
    });

    const log = `2025년 8월 4일부터 자동갱신 · 회원 ${autoMembers.length}가족 · 입금 ${bankTransactions.length}건 · 납부 ${matched}건 · 선납 ${multiMonthMatched}건 · 자동이체 ${autoTransferDetected}건 · 확인필요 ${skippedWrongAmount}건 · 미매칭 ${unmatched}건`;

    return {
      ...baseData,
      members: autoMembers,
      rounds: nextRounds,
      payments: nextPayments,
      bankTransactions,
      accountBalance: Math.max(CURRENT_ACCOUNT_BALANCE, getAccountBalanceFromTransactions(bankTransactions)),
      lastSyncedAt: new Date().toISOString(),
      syncMonths: months,
      withdrawals: baseData.withdrawals || sampleWithdrawals,
      syncLog: log,
    };
  };

  const runFullAutoSync = (months = syncMonths, silent = false) => {
    setIsSyncing(true);
    setData((prev) => {
      const nextData = applyAutoMatch(prev, months);
      setSyncLog(nextData.syncLog);
      if (!nextData.rounds.some((r) => r.id === selectedRoundId)) {
        setSelectedRoundId(nextData.rounds[nextData.rounds.length - 1]?.id || selectedRoundId);
      }
      Object.entries(nextData.payments || {}).forEach(([roundId, paymentMap]) => {
        Object.entries(paymentMap || {}).forEach(([memberId, payment]) => {
          if (payment?.source === "bank_auto_sync" || payment?.source === "bank_auto_transfer") upsertPaymentToSupabase(roundId, memberId, payment);
        });
      });
      return nextData;
    });
    setTimeout(() => setIsSyncing(false), silent ? 150 : 500);
  };

  const togglePaid = (memberId) => {
    if (!requireAdmin()) return;
    const current = roundPayments[memberId] || { paid: false };
    const nextPayment = current.paid
      ? { paid: false, paidAt: "", memo: "", source: "manual" }
      : { paid: true, paidAt: todayString(), memo: "수동 체크", source: "manual" };
    setData((prev) => ({
      ...prev,
      payments: {
        ...prev.payments,
        [selectedRound.id]: { ...(prev.payments[selectedRound.id] || {}), [memberId]: nextPayment },
      },
    }));
    upsertPaymentToSupabase(selectedRound.id, memberId, nextPayment);
  };

  const addMember = () => {
    if (!requireAdmin()) return;
    const name = newName.trim();
    if (!name) return;
    const member = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name,
      kakaoName: newKakaoName.trim() || name,
      phone: newPhone.trim(),
      spouseName: newSpouseName.trim(),
      spouseKakaoName: newSpouseKakaoName.trim() || newSpouseName.trim(),
      memberCount: newSpouseName.trim() || newSpouseKakaoName.trim() ? 2 : 1,
      role: "member",
    };
    setData((prev) => ({ ...prev, members: [...prev.members, member] }));
    insertMemberToSupabase(member);
    setNewName("");
    setNewKakaoName("");
    setNewPhone("");
    setNewSpouseName("");
    setNewSpouseKakaoName("");
  };

  const startEditMember = (member) => {
    if (!requireAdmin()) return;
    setEditingMemberId(member.id);
    setEditForm({
      name: member.name || "",
      kakaoName: member.kakaoName || "",
      phone: member.phone || "",
      spouseName: member.spouseName || "",
      spouseKakaoName: member.spouseKakaoName || "",
      prepaid: Boolean(member.prepaid),
    });
  };

  const cancelEditMember = () => {
    setEditingMemberId(null);
    setEditForm({ name: "", kakaoName: "", phone: "", spouseName: "", spouseKakaoName: "", prepaid: false });
  };

  const saveEditMember = () => {
    if (!requireAdmin()) return;
    const name = editForm.name.trim();
    if (!name) return;
    let updatedMember = null;
    setData((prev) => ({
      ...prev,
      members: prev.members.map((member) => {
        if (member.id !== editingMemberId) return member;
        updatedMember = {
          ...member,
          name,
          kakaoName: editForm.kakaoName.trim() || name,
          phone: editForm.phone.trim(),
          spouseName: editForm.spouseName.trim(),
          spouseKakaoName: editForm.spouseKakaoName.trim() || editForm.spouseName.trim(),
          memberCount: editForm.spouseName.trim() || editForm.spouseKakaoName.trim() ? 2 : 1,
          prepaid: Boolean(editForm.prepaid),
        };
        return updatedMember;
      }),
    }));
    if (updatedMember) updateMemberToSupabase(updatedMember);
    cancelEditMember();
  };

  const removeMember = (memberId) => {
    if (!requireAdmin()) return;
    setData((prev) => {
      const nextPayments = { ...prev.payments };
      Object.keys(nextPayments).forEach((roundId) => {
        const copied = { ...nextPayments[roundId] };
        delete copied[memberId];
        nextPayments[roundId] = copied;
      });
      return { ...prev, members: prev.members.filter((m) => m.id !== memberId), payments: nextPayments };
    });
    deleteMemberFromSupabase(memberId);
  };

  const createNextRound = () => {
    if (!requireAdmin()) return;

    const currentRounds = cleanRounds(data.rounds);
    const last = currentRounds[currentRounds.length - 1];
    const nextId = addMonthsToMonthId(last.id, 1);
    const round = makeRoundById(nextId);
    const alreadyExists = currentRounds.some((item) => item.id === nextId);

    let nextPayments = {
      ...(data.payments || {}),
      [nextId]: data.payments?.[nextId] || {},
    };

    const previousRoundPayments = data.payments?.[last.id] || {};

    data.members.forEach((member) => {
      const prevPaid = previousRoundPayments?.[member.id];
      const shouldCarry = Boolean(member.prepaid || prevPaid?.prepaid || prevPaid?.monthsPaid > 1);

      if (!shouldCarry) return;

      nextPayments[nextId][member.id] = {
        paid: true,
        paidAt: prevPaid?.paidAt || todayString(),
        memo: "선납 자동 적용",
        source: "prepaid_auto_apply",
        prepaid: true,
        monthsPaid: Math.max(1, Number(prevPaid?.monthsPaid || 1) - 1),
      };
    });

    setData((prev) => {
      const prevRounds = cleanRounds(prev.rounds);
      const exists = prevRounds.some((item) => item.id === nextId);

      return {
        ...prev,
        rounds: exists ? prevRounds : cleanRounds([...prevRounds, round]),
        payments: nextPayments,
      };
    });

    setSelectedRoundId(nextId);

    if (!alreadyExists) {
      insertRoundToSupabase(round);
      Object.entries(nextPayments[nextId] || {}).forEach(([memberId, payment]) => {
        upsertPaymentToSupabase(nextId, memberId, payment);
      });
      setRoundPopupMessage(`${round.label}가 생성되고 선납 회원이 자동 적용되었습니다.`);
    } else {
      setRoundPopupMessage(`${round.label}는 이미 생성되어 있습니다.`);
    }

    setRoundCreatedPopup(true);
  };

  const deleteLatestRound = () => {
    if (!requireAdmin()) return;

    const currentRounds = cleanRounds(data.rounds);
    if (currentRounds.length <= 1) {
      setRoundPopupMessage("삭제할 회차가 없습니다.");
      setRoundCreatedPopup(true);
      return;
    }

    const latestRound = currentRounds[currentRounds.length - 1];
    const currentMonthId = getCurrentMonthId();

    if (latestRound.id <= currentMonthId) {
      setRoundPopupMessage("현재 진행중인 회차와 지난 회차는 안전을 위해 삭제할 수 없습니다.");
      setRoundCreatedPopup(true);
      return;
    }

    const nextSelectedRoundId = currentRounds[currentRounds.length - 2]?.id || currentMonthId;

    setData((prev) => {
      const nextPayments = { ...(prev.payments || {}) };
      delete nextPayments[latestRound.id];

      return {
        ...prev,
        rounds: cleanRounds((prev.rounds || []).filter((round) => round.id !== latestRound.id)),
        payments: nextPayments,
      };
    });

    setSelectedRoundId(nextSelectedRoundId);
    deleteRoundFromSupabase(latestRound.id);
    setRoundPopupMessage(`${latestRound.label}가 삭제되었습니다.`);
    setRoundCreatedPopup(true);
  };

  const runBankAutoMatch = () => {
    if (!requireAdmin()) return;
    runFullAutoSync(syncMonths);
  };

  const previewNotificationParse = () => {
    const parsed = parseKakaoBankNotification(notificationText);
    setParsedPreview(parsed);
    if (!parsed) alert("입금 알림으로 인식하지 못했습니다.");
  };

  const saveParsedNotification = () => {
    if (!requireAdmin()) return;
    const parsed = parsedPreview || parseKakaoBankNotification(notificationText);
    if (!parsed) return alert("저장할 입금 알림을 인식하지 못했습니다.");
    setData((prev) => {
      const exists = (prev.bankTransactions || []).some((tx) => tx.id === parsed.id);
      const nextTransactions = exists ? prev.bankTransactions : [parsed, ...(prev.bankTransactions || [])];
      return { ...prev, bankTransactions: nextTransactions, accountBalance: Math.max(CURRENT_ACCOUNT_BALANCE, getAccountBalanceFromTransactions(nextTransactions)) };
    });
    upsertBankTransactionToSupabase(parsed);
    setNotificationText("");
    setParsedPreview(null);
    setSyncLog(`입금 알림 등록 완료 · ${parsed.depositor} · ${formatWon(parsed.amount)}`);
    setTimeout(() => runFullAutoSync(syncMonths), 50);
  };

  const copyMessage = async () => {
    try {
      await navigator.clipboard.writeText(unpaidMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch (error) {
      console.warn("clipboard blocked", error);
      alert("복사 권한이 차단되었습니다. 실제 배포 환경에서는 정상 동작할 수 있습니다.");
    }
  };

  const createKakaoReminderLogs = () => {
    if (!requireAdmin()) return;
    const logs = membersWithStatus.filter((m) => !m.paid).map((m) => ({
      id: `log-${selectedRound.id}-${m.id}-${Date.now()}`,
      roundId: selectedRound.id,
      memberId: m.id,
      memberName: m.name,
      kakaoName: m.kakaoName,
      message: unpaidMessage,
      status: "ready",
      createdAt: new Date().toISOString(),
    }));
    setData((prev) => ({ ...prev, notificationLogs: [...logs, ...(prev.notificationLogs || [])] }));
    insertNotificationLogsToSupabase(logs);
    setSyncLog(`미납 알림 ${logs.length}건 생성 완료`);
  };

  const exportCsv = () => {
    const header = ["회차", "이름", "카카오명", "인원수", "월납부금", "납부여부", "메모"];
    const rows = membersWithStatus.map((m) => [selectedRound.label, m.name, m.kakaoName, getMemberCount(m), getMonthlyDue(m), m.paid ? "완료" : "미납", m.memo || ""]);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join(String.fromCharCode(10));
    const blob = new Blob([String.fromCharCode(0xfeff) + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `으뜸회_${selectedRound.id}_납부현황.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-md pb-28">
        <header className="sticky top-0 z-20 bg-slate-50/90 px-5 py-4 backdrop-blur">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">모임 회비 관리</p>
              <h1 className="text-2xl font-bold tracking-tight">으뜸회</h1>
              <p className="mt-1 text-xs text-slate-400">모임 시작일 · 2025년 8월 4일</p>
            </div>
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setActiveTab("admin")}>
              {isAdmin ? <ShieldCheck className="h-5 w-5 text-blue-600" /> : <Settings className="h-5 w-5" />}
            </Button>
          </div>
        </header>

        <main className="space-y-4 px-5">
          {activeTab === "main" && (
            <>
              <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <Card onClick={() => runFullAutoSync(syncMonths)} className="cursor-pointer overflow-hidden rounded-3xl border-0 bg-blue-500 text-white shadow-xl shadow-blue-200 transition active:scale-[0.99]">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm text-blue-100">카카오뱅크 연결 계좌</p>
                        <p className="mt-2 text-lg font-black tracking-tight">{ACCOUNT_NUMBER}</p>
                        <p className="mt-1 text-base font-bold text-blue-50">예금주: {ACCOUNT_OWNER}</p>
                        <p className="mt-1 text-xs text-blue-100">모임 시작일: {MEETING_START_DATE}</p>
                      </div>
                      <div className="rounded-2xl bg-white/20 p-3"><RefreshCw className={`h-6 w-6 ${isSyncing ? "animate-spin" : ""}`} /></div>
                    </div>
                    <div className="mt-8">
                      <p className="text-sm text-blue-100">카카오뱅크 최종 확인 금액</p>
                      <p className="mt-1 text-4xl font-black tracking-tight">{formatWon(finalAccountBalance)}</p>
                      <p className="mt-2 text-xs text-blue-100">카드 누르면 자동 새로고침</p>
                      {data.lastSyncedAt && <p className="mt-1 text-xs text-blue-100">마지막 업데이트: {new Date(data.lastSyncedAt).toLocaleString("ko-KR")}</p>}
                    </div>
                  </CardContent>
                </Card>
              </motion.section>

              

              <RoundSelector rounds={data.rounds} selectedRoundId={selectedRoundId} setSelectedRoundId={setSelectedRoundId} />

              <section className="grid grid-cols-3 gap-3">
                <StatCard label="전체" value={totalHouseCount} subLabel="가족" />
                <StatCard label="완료" value={paidCount} subLabel="가족" color="text-blue-600" />
                <StatCard label="미납" value={unpaidCount} subLabel="가족" color="text-slate-400" />
              </section>

              <Card className="rounded-3xl border-0 shadow-sm">
                <CardContent className="p-5">
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="flex items-end gap-2 leading-none"><span className="text-2xl font-black text-blue-600">{selectedRound?.label?.match(/(\d+)월/)?.[1] ? `${selectedRound.label.match(/(\d+)월/)?.[1]}월` : "이번달"}</span><p className="text-sm font-semibold">달성도</p></div>
                      <p className="mt-1 text-xs text-slate-500">{selectedRound?.label || "선택 회차"} · 총 {totalHouseCount}가족 · {totalPeopleCount}명</p>
                      <p className="mt-1 text-xs text-slate-500">목표 {formatWon(target)} 중 {formatWon(collected)} 확인</p>
                    </div>
                    <p className="text-2xl font-black text-blue-600">{progress}%</p>
                  </div>
                  <div className="mt-4 h-3 overflow-hidden rounded-full bg-slate-100">
                    <motion.div className="h-full rounded-full bg-blue-500" initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.5 }} />
                  </div>
                </CardContent>
              </Card>

              <MemberSummary members={membersWithStatus} selectedRound={selectedRound} rounds={data.rounds} payments={data.payments} />
              <WithdrawalList round={selectedRound} withdrawals={selectedWithdrawals} total={selectedWithdrawalTotal} />
            </>
          )}

          {activeTab === "members" && (
            !isAdmin ? (
              <AdminOnlyCard setActiveTab={setActiveTab} />
            ) : (
              <>
                <MemberEditorCard
                  search={search}
                  setSearch={setSearch}
                  newName={newName}
                  setNewName={setNewName}
                  newKakaoName={newKakaoName}
                  setNewKakaoName={setNewKakaoName}
                  newPhone={newPhone}
                  setNewPhone={setNewPhone}
                  newSpouseName={newSpouseName}
                  setNewSpouseName={setNewSpouseName}
                  newSpouseKakaoName={newSpouseKakaoName}
                  setNewSpouseKakaoName={setNewSpouseKakaoName}
                  addMember={addMember}
                />
                <MemberList
                  members={filteredMembers}
                  togglePaid={togglePaid}
                  removeMember={removeMember}
                  isAdmin={isAdmin}
                  editingMemberId={editingMemberId}
                  editForm={editForm}
                  setEditForm={setEditForm}
                  startEditMember={startEditMember}
                  cancelEditMember={cancelEditMember}
                  saveEditMember={saveEditMember}
                />
              </>
            )
          )}

          {activeTab === "admin" && (
            <>
              {roundCreatedPopup && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-6">
              <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-100">
                  <CheckCircle2 className="h-7 w-7 text-blue-600" />
                </div>
                <h3 className="mt-4 text-xl font-black text-slate-900">다음 회차 생성 완료</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {roundPopupMessage || "새로운 회차가 정상적으로 생성되었습니다."}
                </p>
                <Button
                  onClick={() => setRoundCreatedPopup(false)}
                  className="mt-5 w-full rounded-2xl bg-blue-500 hover:bg-blue-600"
                >
                  확인
                </Button>
              </div>
            </div>
          )}
              <AdminPanel
                isAdmin={isAdmin}
              pin={pin}
              setPin={setPin}
              loginAdmin={loginAdmin}
              isLoggingIn={isLoggingIn}
              logoutAdmin={logoutAdmin}
              createNextRound={createNextRound}
              deleteLatestRound={deleteLatestRound}
              runBankAutoMatch={runBankAutoMatch}
              exportCsv={exportCsv}
              copyMessage={copyMessage}
              copied={copied}
              unpaidMessage={unpaidMessage}
              createKakaoReminderLogs={createKakaoReminderLogs}
              syncLog={syncLog}
              syncMonths={syncMonths}
              setSyncMonths={setSyncMonths}
              isSyncing={isSyncing}
              notificationText={notificationText}
              setNotificationText={setNotificationText}
              parsedPreview={parsedPreview}
              previewNotificationParse={previewNotificationParse}
              saveParsedNotification={saveParsedNotification}
              />
            </>
          )}
        </main>

        <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-md -translate-x-1/2 border-t bg-white/95 px-5 py-3 backdrop-blur">
          <div className="grid grid-cols-3 gap-2 text-xs font-semibold text-slate-500">
            <TabButton active={activeTab === "main"} onClick={() => setActiveTab("main")} icon={<CreditCard className="h-5 w-5" />} label="메인" />
            <TabButton active={activeTab === "members"} onClick={() => setActiveTab("members")} icon={<Users className="h-5 w-5" />} label="회원" />
            <TabButton active={activeTab === "admin"} onClick={() => setActiveTab("admin")} icon={<Lock className="h-5 w-5" />} label="관리자" />
          </div>
        </nav>
      </div>
    </div>
  );
}

function StatCard({ label, value, subLabel, color = "text-slate-900" }) {
  return (
    <Card className="rounded-3xl border-0 shadow-sm">
      <CardContent className="p-4 text-center">
        <p className="text-xs font-medium text-slate-400">{label}</p>
        <p className={`mt-2 text-3xl font-black tracking-tight ${color}`}>{value}</p>
        {subLabel && <p className="mt-1 text-[11px] font-medium text-slate-300">{subLabel}</p>}
      </CardContent>
    </Card>
  );
}

function RoundSelector({ rounds, selectedRoundId, setSelectedRoundId }) {
  return (
    <Card className="rounded-3xl border-0 shadow-sm">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 rounded-2xl bg-slate-100 px-3 py-3 text-sm font-semibold">
          <History className="h-4 w-4 shrink-0 text-blue-600" />
          <select className="min-w-0 flex-1 bg-transparent outline-none" value={selectedRoundId} onChange={(e) => setSelectedRoundId(e.target.value)}>
            {rounds.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>
      </CardContent>
    </Card>
  );
}

function MemberSummary({ members, selectedRound, rounds = [], payments = {} }) {
  const [selectedMember, setSelectedMember] = useState(null);

  const sortedRounds = useMemo(() => {
    return [...(rounds || [])].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  }, [rounds]);

  const selectedMemberHistory = useMemo(() => {
    if (!selectedMember) return [];
    return sortedRounds.map((round) => {
      const payment = payments?.[round.id]?.[selectedMember.id] || {};
      return {
        round,
        payment,
        paid: Boolean(payment.paid),
      };
    });
  }, [payments, selectedMember, sortedRounds]);

  const groupedHistory = useMemo(() => {
    return selectedMemberHistory.reduce((acc, item) => {
      const year = String(item.round.id).slice(0, 4);
      if (!acc[year]) acc[year] = [];
      acc[year].push(item);
      return acc;
    }, {});
  }, [selectedMemberHistory]);

  return (
    <>
      <Card className="rounded-3xl border-0 shadow-sm">
        <CardContent className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold">회원 현황</h2>
              <p className="mt-1 text-xs text-slate-500">회원을 누르면 월별 납부 상태를 한눈에 볼 수 있습니다.</p>
            </div>
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{members.length}가족</div>
          </div>
          <div className="mt-4 max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {members.map((member) => {
              const isCouple = getMemberCount(member) === 2;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setSelectedMember(member)}
                  className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-left transition hover:bg-slate-100 active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-bold">{member.name}</p>
                      {isCouple && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-600">배우자</span>}
                      {member.prepaid && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">선납</span>}
                    </div>
                    <div className="mt-1 space-y-1 text-xs">
                      <p className="text-slate-400">{isCouple ? "2인 회비" : "이번 회차 회비"} · {formatWon(getMonthlyDue(member))}</p>
                      <p className={member.paid ? "font-semibold text-blue-500" : "text-slate-400"}>
                        {member.paid ? `입금 확인 · ${member.paidAt || "확인완료"}` : "아직 입금 확인 전"}
                      </p>
                    </div>
                  </div>
                  <div className={`rounded-full px-3 py-1 text-xs font-bold ${member.paid ? "bg-blue-100 text-blue-700" : "bg-slate-200 text-slate-500"}`}>
                    {member.paid ? "완료" : "미납"}
                  </div>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-center text-xs text-slate-400">회원 클릭 시 1월~12월 완료/미납 팝업 표시</p>
        </CardContent>
      </Card>

      {selectedMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-5 py-8 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="max-h-[88vh] w-full max-w-md overflow-hidden rounded-[2rem] bg-white shadow-2xl"
          >
            <div className="relative overflow-hidden bg-gradient-to-br from-blue-500 to-indigo-500 px-5 pb-5 pt-5 text-white">
              <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-white/10" />
              <div className="absolute -bottom-12 left-8 h-24 w-24 rounded-full bg-white/10" />

              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-blue-100">회원 납부 상세</p>
                  <h3 className="mt-1 text-2xl font-black">{selectedMember.name}</h3>
                  <p className="mt-1 text-xs text-blue-100">
                    {getMemberCount(selectedMember)}인 · 월 {formatWon(getMonthlyDue(selectedMember))}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedMember(null)}
                  className="rounded-full bg-white/20 p-2 text-white transition active:scale-95"
                >
                  <XCircle className="h-5 w-5" />
                </button>
              </div>

              <div className="relative mt-4 rounded-3xl bg-white/15 p-4 backdrop-blur">
                <p className="text-sm font-bold">월별 납부 체크</p>
                <p className="mt-1 text-xs leading-5 text-blue-100">각 월 카드에서 완료/미납 상태만 간단히 확인할 수 있습니다.</p>
              </div>
            </div>

            <div className="max-h-[58vh] overflow-y-auto bg-slate-50 px-5 pb-6 pt-5">
              {Object.entries(groupedHistory).map(([year, items]) => (
                <div key={year} className="mb-6 last:mb-0">
                  <div className="mb-3 flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-blue-500" />
                    <h4 className="text-sm font-black text-slate-800">{year}년</h4>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {items.map(({ round, paid }) => {
                      const monthText = `${Number(String(round.id).slice(5, 7))}월`;
                      return (
                        <div
                          key={round.id}
                          className={`rounded-2xl border px-2 py-3 text-center shadow-sm ${paid ? "border-blue-100 bg-white" : "border-slate-100 bg-white/70"}`}
                        >
                          <div className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full ${paid ? "bg-blue-500 text-white" : "bg-slate-100 text-slate-300"}`}>
                            {paid ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                          </div>
                          <p className="mt-2 text-sm font-black text-slate-800">{monthText}</p>
                          <p className={`mt-1 text-[11px] font-bold ${paid ? "text-blue-600" : "text-slate-400"}`}>
                            {paid ? "완료" : "미납"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              {!selectedMemberHistory.length && (
                <div className="rounded-2xl bg-white p-6 text-center text-sm text-slate-400">표시할 회차가 없습니다.</div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </>
  );
}

function WithdrawalList({ round, withdrawals, total }) {
  return (
    <Card className="rounded-3xl border-0 shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <div><h2 className="font-bold">출금 내역</h2><p className="mt-1 text-xs text-slate-500">{round?.label || "선택 회차"} 기준</p></div>
          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{formatWon(total)}</div>
        </div>
        {withdrawals.length === 0 ? <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-center text-sm text-slate-400">이 회차에는 등록된 출금 내역이 없습니다.</div> : (
          <div className="mt-4 space-y-2">
            {withdrawals.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.title}</p><p className="mt-1 text-xs text-slate-400">{item.date}{item.memo ? ` · ${item.memo}` : ""}</p>{item.balanceAfter && <p className="mt-1 text-xs text-slate-400">출금 후 잔액 {formatWon(item.balanceAfter)}</p>}</div>
                <p className="shrink-0 text-sm font-black text-slate-600">-{formatWon(item.amount)}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function AdminOnlyCard({ setActiveTab }) {
  return (
    <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="flex flex-col items-center justify-center gap-3 p-10 text-center"><ShieldCheck className="h-10 w-10 text-blue-500" /><div><h2 className="text-lg font-bold">관리자 전용 메뉴</h2><p className="mt-1 text-sm text-slate-500">회원 등록 및 수정은 관리자만 가능합니다.</p></div><Button onClick={() => setActiveTab("admin")} className="rounded-2xl bg-blue-500 hover:bg-blue-600">관리자 로그인</Button></CardContent></Card>
  );
}

function MemberEditorCard(props) {
  return (
    <Card className="rounded-3xl border-0 shadow-sm">
      <CardContent className="space-y-3 p-4">
        <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={props.search} onChange={(e) => props.setSearch(e.target.value)} placeholder="회원 검색" className="rounded-2xl border-0 bg-slate-100 pl-9" /></div>
        <div className="grid grid-cols-1 gap-2">
          <Input value={props.newName} onChange={(e) => props.setNewName(e.target.value)} placeholder="회원 이름" className="rounded-2xl" />
          <Input value={props.newKakaoName} onChange={(e) => props.setNewKakaoName(e.target.value)} placeholder="입금자명 / 카카오명" className="rounded-2xl" />
          <Input value={props.newPhone} onChange={(e) => props.setNewPhone(e.target.value)} placeholder="전화번호 선택 입력" className="rounded-2xl" />
          <div className="rounded-2xl bg-slate-50 p-3"><p className="mb-2 text-xs font-bold text-slate-500">배우자 함께 등록</p><div className="grid grid-cols-1 gap-2"><Input value={props.newSpouseName} onChange={(e) => props.setNewSpouseName(e.target.value)} placeholder="배우자 이름 선택 입력" className="rounded-2xl bg-white" /><Input value={props.newSpouseKakaoName} onChange={(e) => props.setNewSpouseKakaoName(e.target.value)} placeholder="배우자 입금자명 / 카톡명" className="rounded-2xl bg-white" /></div></div>
          <Button onClick={props.addMember} className="rounded-2xl bg-blue-500 hover:bg-blue-600"><Plus className="mr-2 h-4 w-4" />회원 추가</Button>
        </div>
      </CardContent>
    </Card>
  );
}

function MemberList({ members, togglePaid, removeMember, editingMemberId, editForm, setEditForm, startEditMember, cancelEditMember, saveEditMember }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between px-1"><h2 className="font-bold">회원 납부 현황</h2><div className="flex items-center gap-1 text-sm text-slate-500"><Users className="h-4 w-4" /> {members.length}가족</div></div>
      {members.map((member) => {
        const isCouple = getMemberCount(member) === 2;
        const isEditing = editingMemberId === member.id;
        return (
          <Card key={member.id} className="rounded-3xl border-0 shadow-sm"><CardContent className="p-4">
            {isEditing ? (
              <div className="space-y-3">
                <h3 className="font-bold text-blue-600">회원 정보 수정</h3>
                <Input value={editForm.name} onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))} placeholder="회원 이름" className="rounded-2xl" />
                <Input value={editForm.kakaoName} onChange={(e) => setEditForm((prev) => ({ ...prev, kakaoName: e.target.value }))} placeholder="본인 입금자명 / 카톡명" className="rounded-2xl" />
                <Input value={editForm.phone} onChange={(e) => setEditForm((prev) => ({ ...prev, phone: e.target.value }))} placeholder="전화번호" className="rounded-2xl" />
                <Input value={editForm.spouseName} onChange={(e) => setEditForm((prev) => ({ ...prev, spouseName: e.target.value }))} placeholder="배우자 이름" className="rounded-2xl" />
                <Input value={editForm.spouseKakaoName} onChange={(e) => setEditForm((prev) => ({ ...prev, spouseKakaoName: e.target.value }))} placeholder="배우자 입금자명" className="rounded-2xl" />
                <label className="flex items-center gap-2 rounded-2xl bg-amber-50 px-3 py-3 text-sm font-semibold text-amber-700">
                  <input
                    type="checkbox"
                    checked={Boolean(editForm.prepaid)}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, prepaid: e.target.checked }))}
                  />
                  선납 회원으로 표시
                </label>
                <div className="grid grid-cols-2 gap-2"><Button onClick={saveEditMember} size="sm" className="rounded-xl bg-blue-500 hover:bg-blue-600">저장</Button><Button onClick={cancelEditMember} size="sm" variant="secondary" className="rounded-xl">취소</Button></div>
              </div>
            ) : (
              <>
                <div className="flex items-start gap-3"><div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${member.paid ? "bg-blue-50 text-blue-600" : "bg-slate-200 text-slate-500"}`}>{member.paid ? <CheckCircle2 className="h-6 w-6" /> : <XCircle className="h-6 w-6" />}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="max-w-[150px] truncate font-bold">{member.name}</p>{isCouple && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-600">배우자 포함</span>}{member.prepaid && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-700">선납</span>}<span className={`rounded-full px-2 py-0.5 text-xs font-bold ${member.paid ? "bg-blue-100 text-blue-700" : "bg-slate-200 text-slate-600"}`}>{member.paid ? "완료" : "미납"}</span></div><p className="mt-2 text-xs text-slate-500">입금자명: {member.kakaoName || member.name}</p><div className="mt-2 space-y-1 text-xs">
                    <p className="text-slate-500">{isCouple ? "2인 회비" : "이번 회차 회비"} · {formatWon(getMonthlyDue(member))}</p>
                    <p className={member.paid ? "font-semibold text-blue-500" : "text-slate-400"}>
                      {member.paid ? `입금 확인 · ${member.paidAt || "확인완료"}` : "아직 입금 확인 전"}
                    </p>
                  </div>
                  <p className="mt-2 break-words text-xs leading-5 text-slate-400">{member.memo || ""}</p></div></div>
                <div className="mt-3 grid grid-cols-3 gap-2"><Button onClick={() => togglePaid(member.id)} size="sm" variant={member.paid ? "secondary" : "default"} className="rounded-xl text-xs">{member.paid ? "취소" : "체크"}</Button><Button onClick={() => startEditMember(member)} size="sm" variant="secondary" className="rounded-xl text-xs">수정</Button><Button onClick={() => removeMember(member.id)} size="sm" variant="secondary" className="rounded-xl text-xs text-slate-500">삭제</Button></div>
              </>
            )}
          </CardContent></Card>
        );
      })}
    </section>
  );
}

function AdminPanel(props) {
  if (!props.isAdmin) {
    return <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="space-y-3 p-5"><div className="flex items-center gap-2"><Lock className="h-5 w-5 text-blue-600" /><h2 className="font-bold">관리자 로그인</h2></div><Input value={props.pin} onChange={(e) => props.setPin(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") props.loginAdmin(); }} placeholder="관리자 PIN 입력" type="password" autoComplete="current-password" className="rounded-2xl" /><Button onClick={props.loginAdmin} disabled={props.isLoggingIn} className="w-full rounded-2xl bg-blue-500 hover:bg-blue-600"><LogIn className="mr-2 h-4 w-4" />{props.isLoggingIn ? "확인 중..." : "로그인"}</Button></CardContent></Card>;
  }

  return (
    <div className="space-y-4">
      <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="space-y-3 p-5"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-blue-600" /><h2 className="font-bold">관리자 모드</h2></div><Button onClick={props.logoutAdmin} size="sm" variant="secondary" className="rounded-xl"><LogOut className="mr-2 h-4 w-4" />로그아웃</Button></div><p className="rounded-2xl bg-slate-100 p-3 text-sm text-slate-600">{props.syncLog}</p></CardContent></Card>

      <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="space-y-3 p-5"><div className="flex items-center gap-2"><AlertCircle className="h-5 w-5 text-blue-600" /><h2 className="font-bold">카카오뱅크 알림 파싱</h2></div><textarea value={props.notificationText} onChange={(e) => props.setNotificationText(e.target.value)} placeholder="카카오뱅크 입금 알림 문구 붙여넣기" className="min-h-24 w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-blue-400" /><div className="grid grid-cols-2 gap-2"><Button onClick={props.previewNotificationParse} variant="secondary" className="rounded-2xl">미리보기</Button><Button onClick={props.saveParsedNotification} className="rounded-2xl bg-blue-500 hover:bg-blue-600">입금내역 저장</Button></div>{props.parsedPreview && <div className="rounded-2xl bg-blue-50 p-3 text-sm text-blue-800"><p><b>입금자</b> {props.parsedPreview.depositor}</p><p><b>금액</b> {formatWon(props.parsedPreview.amount)}</p><p><b>날짜</b> {props.parsedPreview.date}</p></div>}</CardContent></Card>

      <Card className="rounded-3xl border-0 shadow-sm"><CardContent className="space-y-3 p-5"><div className="flex items-center gap-2"><Database className="h-5 w-5 text-blue-600" /><h2 className="font-bold">관리 기능</h2></div><div className="grid grid-cols-1 gap-2"><Button onClick={props.runBankAutoMatch} className="rounded-2xl bg-blue-500 hover:bg-blue-600"><RefreshCw className={`mr-2 h-4 w-4 ${props.isSyncing ? "animate-spin" : ""}`} />입금내역 자동 매칭</Button><Button onClick={props.createNextRound} variant="secondary" className="rounded-2xl"><Plus className="mr-2 h-4 w-4" />다음 회차 생성</Button><Button onClick={props.deleteLatestRound} variant="secondary" className="rounded-2xl text-slate-600"><XCircle className="mr-2 h-4 w-4" />마지막 회차 삭제</Button><Button onClick={props.exportCsv} variant="secondary" className="rounded-2xl"><Download className="mr-2 h-4 w-4" />CSV 다운로드</Button><Button onClick={props.createKakaoReminderLogs} variant="secondary" className="rounded-2xl"><Bell className="mr-2 h-4 w-4" />미납 알림 로그 생성</Button></div></CardContent></Card>

      <Card className="rounded-3xl border-0 bg-slate-900 text-white shadow-sm"><CardContent className="space-y-4 p-5"><div className="flex items-center gap-2"><Bell className="h-5 w-5 text-blue-300" /><h2 className="font-bold">미납 카톡 안내 문구</h2></div><p className="whitespace-pre-line rounded-2xl bg-white/10 p-4 text-sm leading-6 text-slate-100">{props.unpaidMessage}</p><Button onClick={props.copyMessage} className="w-full rounded-2xl bg-white text-slate-900 hover:bg-slate-100"><Copy className="mr-2 h-4 w-4" />{props.copied ? "복사 완료" : "문구 복사하기"}</Button></CardContent></Card>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }) {
  return <button onClick={onClick} className={`flex flex-col items-center gap-1 rounded-2xl py-2 ${active ? "bg-blue-50 text-blue-600" : "text-slate-500"}`}>{icon}<span>{label}</span></button>;
}
