const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sendAdminMessage(env, chatId, message) {
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO telegram_send_limits (chat_id, last_sent_ms, blocked_until_ms) VALUES (?1, 0, 0) ON CONFLICT(chat_id) DO NOTHING"
  ).bind(String(chatId)).run();

  const reserved = await env.DB.prepare(
    "UPDATE telegram_send_limits SET last_sent_ms = ?2 WHERE chat_id = ?1 AND blocked_until_ms <= ?2 AND last_sent_ms <= ?3 RETURNING chat_id"
  ).bind(String(chatId), now, now - 1000).first();

  if (!reserved) return { sent: false, reason: "cooldown_or_retry_after" };

  const response = await fetch("https://api.telegram.org/bot" + env.MANAGER_BOT_TOKEN + "/sendMessage", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text: message })
  });

  let result;
  try { result = await response.json(); }
  catch { return { sent: false, reason: "invalid_telegram_response" }; }

  if (response.status === 429 || result?.error_code === 429) {
    const retryAfter = Math.max(1, Number(result?.parameters?.retry_after) || 1);
    await env.DB.prepare(
      "UPDATE telegram_send_limits SET blocked_until_ms = MAX(blocked_until_ms, ?2) WHERE chat_id = ?1"
    ).bind(String(chatId), now + retryAfter * 1000).run();
    return { sent: false, reason: "rate_limited" };
  }

  if (response.status === 403 || result?.error_code === 403) {
    await env.DB.prepare(
      "UPDATE telegram_send_limits SET blocked_until_ms = 9223372036854775807 WHERE chat_id = ?1"
    ).bind(String(chatId)).run();
    return { sent: false, reason: "chat_forbidden" };
  }

  return { sent: response.ok && result?.ok === true, reason: result?.ok ? "ok" : "telegram_error" };
}

function getCommand(text) {
  if (typeof text !== "string") return "";
  return text.trim().split(/\s+/, 1)[0].split("@", 1)[0].toLowerCase();
}

async function handleTelegramWebhook(request, env) {
  const supplied = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (!safeEqual(supplied, env.WEBHOOK_SECRET)) return new Response("Forbidden", { status: 403 });

  let update;
  try { update = await request.json(); }
  catch { return new Response("Bad Request", { status: 400 }); }

  const msg = update?.message;
  const chat = msg?.chat;
  if (!chat || chat.type !== "private" || String(chat.id) !== String(env.ADMIN_CHAT_ID)) return new Response("OK");

  const command = getCommand(msg.text);
  const panelUrl = env.PANEL_URL || "https://github.com/foxy-ai-dev/panel";
  const help = [
    "🦊 Foxy AI Developer Panel",
    "/start — شروع",
    "/help — راهنما",
    "/panel — لینک پنل",
    "/status — وضعیت بات مدیریتی",
    "",
    "این بات فقط برای مدیر تعیین‌شده فعال است."
  ].join("\n");

  let answer;
  switch (command) {
    case "/start": answer = "🦊 بات مدیریتی فاکسی فعال است.\nبرای راهنما /help را بفرست."; break;
    case "/help": answer = help; break;
    case "/panel": answer = "🦊 Foxy AI Developer Panel\n" + panelUrl; break;
    case "/status": answer = "بات مدیریتی آمادهٔ پاسخ‌گویی است.\nاتصال پنل و سرویس‌ها باید جداگانه پیکربندی شود."; break;
    default: return new Response("OK");
  }

  // Never log tokens, private messages, or Telegram API request URLs.
  await sendAdminMessage(env, chat.id, answer);
  return new Response("OK");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/api/health") {
      return json({ ok: true, service: "foxy-ai-developer-panel" });
    }
    if (request.method === "POST" && url.pathname === "/telegram/webhook") {
      if (!env.DB || !env.MANAGER_BOT_TOKEN || !env.WEBHOOK_SECRET || !env.ADMIN_CHAT_ID) {
        return json({ ok: false, error: "server_not_configured" }, 503);
      }
      return handleTelegramWebhook(request, env);
    }
    if (env.ASSETS) return env.ASSETS.fetch(request);
    return json({ ok: false, error: "not_found" }, 404);
  }
};
