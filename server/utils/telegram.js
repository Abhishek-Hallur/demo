/**
 * Telegram Bot alert helper.
 * Sends alert notifications via Telegram Bot HTTP API when configured.
 * Silently no-ops if TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is unset.
 */

/**
 * Send a text notification to the configured Telegram chat.
 * Never throws — network or API errors are logged and returned gracefully.
 *
 * @param {string} text - Message body to send
 * @returns {Promise<{ sent: boolean, reason?: string }>}
 */
async function sendTelegramAlert(text) {
  const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || '').trim();

  if (!token || !chatId) {
    return { sent: false, reason: 'not_configured' };
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`⚠️ Telegram API error (${response.status}): ${errorText}`);
      return { sent: false, reason: `http_${response.status}` };
    }

    return { sent: true };
  } catch (err) {
    console.error(`⚠️ Telegram request failed: ${err.message}`);
    return { sent: false, reason: err.message };
  }
}

module.exports = { sendTelegramAlert };
