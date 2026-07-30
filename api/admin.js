import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";

/**
 * 관리자 쓰기 전용 엔드포인트.
 *
 * 여기서만 service role 키를 씁니다. 이 파일은 Vercel 서버에서만 실행되고
 * 클라이언트 번들에 포함되지 않으므로, ADMIN_PIN과 service role 키가 노출되지 않습니다.
 */

const ADMIN_PIN = process.env.ADMIN_PIN || "";
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

function pinMatches(input) {
  if (!ADMIN_PIN || typeof input !== "string" || !input) return false;
  const a = Buffer.from(input);
  const b = Buffer.from(ADMIN_PIN);
  // 길이가 다르면 timingSafeEqual이 예외를 던지므로 먼저 걸러냅니다.
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function memberRow(member) {
  const memberCount = member.memberCount || (member.spouseName ? 2 : 1);
  return {
    name: member.name,
    kakao_name: member.kakaoName || member.name,
    phone: member.phone || "",
    role: member.role || "member",
    spouse_name: member.spouseName || "",
    spouse_kakao_name: member.spouseKakaoName || "",
    member_count: memberCount,
  };
}

const actions = {
  async verifyPin() {
    return { ok: true };
  },

  async upsertPayment(db, { roundId, memberId, payment }) {
    const { error } = await db.from("payments").upsert(
      {
        round_id: roundId,
        member_id: memberId,
        paid: Boolean(payment.paid),
        paid_at: payment.paidAt || null,
        memo: payment.memo || "",
        source: payment.source || "",
        transaction_id: payment.transactionId || null,
        prepaid: Boolean(payment.prepaid),
        months_paid: payment.monthsPaid || 1,
      },
      { onConflict: "round_id,member_id" }
    );
    if (error) throw error;
    return { ok: true };
  },

  async insertMember(db, { member }) {
    const { data, error } = await db
      .from("members")
      .insert({ id: member.id, ...memberRow(member) })
      .select()
      .single();
    if (error) throw error;
    return { ok: true, member: data };
  },

  async updateMember(db, { member }) {
    const { error } = await db.from("members").update(memberRow(member)).eq("id", member.id);
    if (error) throw error;
    return { ok: true };
  },

  async deleteMember(db, { memberId }) {
    const paymentsResult = await db.from("payments").delete().eq("member_id", memberId);
    if (paymentsResult.error) throw paymentsResult.error;
    const { error } = await db.from("members").delete().eq("id", memberId);
    if (error) throw error;
    return { ok: true };
  },

  async insertRound(db, { round }) {
    const { error } = await db.from("rounds").insert({
      id: round.id,
      label: round.label,
      fee: round.fee,
      status: round.status || "open",
    });
    if (error) throw error;
    return { ok: true };
  },

  async deleteRound(db, { roundId }) {
    const paymentsResult = await db.from("payments").delete().eq("round_id", roundId);
    if (paymentsResult.error) throw paymentsResult.error;
    const { error } = await db.from("rounds").delete().eq("id", roundId);
    if (error) throw error;
    return { ok: true };
  },

  async insertNotificationLogs(db, { logs }) {
    if (!Array.isArray(logs) || !logs.length) return { ok: true, inserted: 0 };
    const rows = logs.map((log) => ({
      id: log.id,
      round_id: log.roundId,
      member_id: log.memberId,
      member_name: log.memberName,
      kakao_name: log.kakaoName,
      message: log.message,
      status: log.status,
      created_at: log.createdAt,
    }));
    const { error } = await db.from("notification_logs").insert(rows);
    if (error) throw error;
    return { ok: true, inserted: rows.length };
  },

  async upsertBankTransaction(db, { tx }) {
    const { error } = await db.from("bank_transactions").upsert(
      {
        id: tx.id,
        depositor: tx.depositor,
        amount: tx.amount,
        date: tx.date,
        raw: tx.raw || "",
        matched_member_id: tx.matchedMemberId || null,
      },
      { onConflict: "id" }
    );
    if (error) throw error;
    return { ok: true };
  },

  async upsertWithdrawal(db, { withdrawal }) {
    const { error } = await db.from("withdrawals").upsert(
      {
        id: withdrawal.id,
        title: withdrawal.title,
        amount: withdrawal.amount,
        date: withdrawal.date,
        memo: withdrawal.memo || "",
        balance_after: withdrawal.balanceAfter || null,
      },
      { onConflict: "id" }
    );
    if (error) throw error;
    return { ok: true };
  },

  async deleteWithdrawal(db, { withdrawalId }) {
    const { error } = await db.from("withdrawals").delete().eq("id", withdrawalId);
    if (error) throw error;
    return { ok: true };
  },
};

export default async function handler(request, response) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    return response.status(405).json({ error: "POST만 허용됩니다." });
  }

  if (!ADMIN_PIN || !SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return response.status(500).json({ error: "서버 환경변수가 설정되지 않았습니다." });
  }

  const body = typeof request.body === "string" ? JSON.parse(request.body || "{}") : request.body || {};
  const { pin, action, payload } = body;

  if (!pinMatches(pin)) {
    return response.status(401).json({ error: "관리자 PIN이 맞지 않습니다." });
  }

  const runner = Object.prototype.hasOwnProperty.call(actions, action) ? actions[action] : null;
  if (!runner) {
    return response.status(400).json({ error: "알 수 없는 요청입니다." });
  }

  try {
    const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const result = await runner(db, payload || {});
    return response.status(200).json(result);
  } catch (error) {
    console.error(`[admin:${action}]`, error);
    return response.status(500).json({ error: error.message || "처리 중 오류가 발생했습니다." });
  }
}
