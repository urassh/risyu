// 都市大の Microsoft ログイン（Entra ID の OIDC、Authorization Code Flow + PKCE）を試すページ。
// 結果は画面に出すだけで、外部に送らない・保存しない（クライアント ID だけ localStorage に置く）。
// ID トークンの署名は検証しない（確認用。本番は ADR 0004 のとおりサーバーで検証する）。

const TCU_TENANT_ID = "46ec3f30-2d4f-4250-82e1-372410d23208";
const SCOPE = "openid profile email";
const redirectUri = `${location.origin}${location.pathname}`;

const $ = (id) => document.getElementById(id);

function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function randomString() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return base64url(new Uint8Array(digest));
}

function decodeJwtPayload(jwt) {
  const part = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const json = new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0)));
  return JSON.parse(json);
}

async function startLogin(event) {
  event.preventDefault();
  const clientId = $("clientId").value.trim();
  const tenant = $("tenant").value.trim();
  localStorage.setItem("entraTest.clientId", clientId);

  const state = randomString();
  const nonce = randomString();
  const verifier = randomString();
  sessionStorage.setItem(
    "entraTest.pending",
    JSON.stringify({ state, nonce, verifier, clientId, tenant }),
  );

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    response_mode: "query",
    scope: SCOPE,
    state,
    nonce,
    code_challenge: await sha256(verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  location.assign(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params}`);
}

function hint(code) {
  if (/AADSTS(65001|90094|90095)/.test(code)) {
    return "ユーザーが自分で同意できない設定です（管理者の承認が必要）。大学の管理者の同意が要ります。";
  }
  if (/AADSTS700016/.test(code)) {
    return "アプリが見つかりません。アプリの登録が「マルチテナント」になっているか確認してください。";
  }
  if (/AADSTS50020/.test(code)) {
    return "このアカウントの種類ではログインできません。都市大アカウントで入っているか確認してください。";
  }
  if (/AADSTS53003/.test(code)) {
    return "大学の条件付きアクセスでブロックされました。";
  }
  if (/AADSTS50011/.test(code)) {
    return `リダイレクト URI が登録と一致しません。登録する値: ${redirectUri}`;
  }
  if (/AADSTS9002326|AADSTS9002327/.test(code)) {
    return "リダイレクト URI を「シングルページ アプリケーション」として登録してください。";
  }
  return "";
}

function line(ok, text) {
  const p = document.createElement("p");
  p.className = ok ? "ok" : "ng";
  p.textContent = `${ok ? "✓" : "✗"} ${text}`;
  return p;
}

function showError(error, description) {
  $("result").hidden = false;
  const text = `${error}\n${description ?? ""}`;
  const h = hint(text);
  $("summary").replaceChildren(line(false, `ログインできませんでした: ${error}`));
  if (h) $("summary").append(line(false, h));
  $("raw").textContent = text;
}

function showClaims(claims, pending) {
  $("result").hidden = false;
  const summary = $("summary");
  summary.replaceChildren(line(true, "ログインできました（同意の段階を通過）"));
  summary.append(
    line(claims.tid === TCU_TENANT_ID, `tid が都市大のテナント: ${claims.tid}`),
    line(claims.nonce === pending.nonce, "nonce が一致"),
    line(claims.aud === pending.clientId, "aud がクライアント ID と一致"),
  );
  for (const key of ["preferred_username", "email", "upn"]) {
    const value = claims[key];
    const match = typeof value === "string" && /^g(\d+)@tcu\.ac\.jp$/i.exec(value);
    summary.append(
      line(
        Boolean(match),
        `${key}: ${value ?? "（なし）"}${match ? ` → 数字部分 ${match[1]}` : ""}`,
      ),
    );
  }

  const rows = Object.entries(claims).map(([key, value]) => {
    const tr = document.createElement("tr");
    const th = document.createElement("th");
    const td = document.createElement("td");
    th.textContent = key;
    td.textContent = typeof value === "object" ? JSON.stringify(value) : String(value);
    tr.append(th, td);
    return tr;
  });
  $("claims").replaceChildren(...rows);
}

async function handleRedirect() {
  const query = new URLSearchParams(location.search);
  if (!query.has("code") && !query.has("error")) return;
  history.replaceState(null, "", redirectUri);

  const pending = JSON.parse(sessionStorage.getItem("entraTest.pending") ?? "null");
  sessionStorage.removeItem("entraTest.pending");

  if (query.has("error")) {
    showError(query.get("error"), query.get("error_description"));
    return;
  }
  if (!pending || query.get("state") !== pending.state) {
    showError("state_mismatch", "state が一致しません。もう一度ログインしてください。");
    return;
  }

  const response = await fetch(
    `https://login.microsoftonline.com/${pending.tenant}/oauth2/v2.0/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: pending.clientId,
        grant_type: "authorization_code",
        code: query.get("code"),
        redirect_uri: redirectUri,
        code_verifier: pending.verifier,
        scope: SCOPE,
      }),
    },
  );
  const body = await response.json();
  if (!response.ok || !body.id_token) {
    showError(body.error ?? `HTTP ${response.status}`, body.error_description);
    return;
  }
  showClaims(decodeJwtPayload(body.id_token), pending);
}

$("clientId").value = localStorage.getItem("entraTest.clientId") ?? "";
$("tenant").value = TCU_TENANT_ID;
$("config").addEventListener("submit", startLogin);
$("clear").addEventListener("click", () => {
  $("result").hidden = true;
  $("claims").replaceChildren();
  $("summary").replaceChildren();
  $("raw").textContent = "";
});
handleRedirect().catch((error) => showError("unexpected", String(error)));
