/**
 * 관리자 쓰기 경로.
 *
 * PIN은 번들에 들어가지 않습니다. 총무가 입력한 PIN을 sessionStorage에 담아두고
 * 쓰기 요청마다 서버로 보내서 서버가 매번 검증합니다.
 * sessionStorage라서 앱을 완전히 닫으면 다시 로그인해야 합니다(총무만 해당).
 */

const PIN_KEY = "eutteumhoe_admin_pin";

export function saveAdminPin(pin) {
  try {
    sessionStorage.setItem(PIN_KEY, pin);
  } catch (error) {
    console.warn("PIN 저장 실패", error);
  }
}

export function getAdminPin() {
  try {
    return sessionStorage.getItem(PIN_KEY) || "";
  } catch (error) {
    return "";
  }
}

export function clearAdminPin() {
  try {
    sessionStorage.removeItem(PIN_KEY);
  } catch (error) {
    /* 무시 */
  }
}

export function hasAdminPin() {
  return Boolean(getAdminPin());
}

/**
 * 서버 액션 호출. 실패하면 throw 하므로 호출부에서 잡아주세요.
 */
export async function adminCall(action, payload = {}, pinOverride) {
  const pin = pinOverride || getAdminPin();
  if (!pin) throw new Error("관리자 로그인이 필요합니다.");

  const response = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin, action, payload }),
  });

  let body = null;
  try {
    body = await response.json();
  } catch (error) {
    /* 본문이 비어 있을 수 있음 */
  }

  if (!response.ok) {
    if (response.status === 401) clearAdminPin();
    throw new Error(body?.error || `요청 실패 (${response.status})`);
  }

  return body;
}

/** PIN이 맞는지 서버에 확인만 하고, 맞으면 저장합니다. */
export async function verifyAndSaveAdminPin(pin) {
  await adminCall("verifyPin", {}, pin);
  saveAdminPin(pin);
}
