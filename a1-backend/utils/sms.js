export async function sendSms(to, text) {
  if (!to) return { queued: false };
  // TODO: integrate provider via env (Twilio/Kavenegar). For now, log.
  console.log(`[sms/dev] to=${to}: ${text}`);
  return { queued: true, dev: true };
}
