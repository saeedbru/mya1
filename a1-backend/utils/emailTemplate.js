export function renderEmail({
  subject,
  previewText,
  heading,
  contentHtml,
  primaryCtaUrl,
  primaryCtaLabel,
  secondaryCtaUrl,
  secondaryCtaLabel,
  locale,
}) {
  const safe = (s) => String(s || "").trim();
  const loc = String(locale || process.env.EMAIL_DEFAULT_LOCALE || process.env.SITE_LANG || process.env.DEFAULT_LOCALE || "en").toLowerCase();
  const isFa = loc.startsWith("fa");
  const dir = isFa ? "rtl" : "ltr";
  const preview = safe(
    previewText || subject || heading || (isFa ? "اعلان A1" : "A1 notification")
  );
  const btn = (url, label, bg = "#1976d2") =>
    url && label
      ? `<a href="${url}" style="display:inline-block;padding:12px 18px;background:${bg};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">${label}</a>`
      : "";

  return `
<!DOCTYPE html>
<html lang="${isFa ? "fa" : "en"}" dir="${dir}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safe(subject) || "A1"}</title>
    <style>
      /* Preheader hide */
      .preheader { display: none !important; visibility: hidden; opacity: 0; color: transparent; height: 0; width: 0; }
      @media (prefers-color-scheme: dark) {
        .card { background: #141414 !important; }
        .text { color: #f0f0f0 !important; }
        .muted { color: #aaaaaa !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background:#f5f7fb;font-family:Segoe UI,Roboto,Arial,sans-serif;" dir="${dir}">
    <span class="preheader">${preview}</span>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background:#f5f7fb;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:640px;">
            <tr>
              <td style="padding:8px 0; text-align:center; font-weight:800; font-size:20px; color:#1976d2;">
                A1
              </td>
            </tr>
            <tr>
              <td class="card" style="background:#ffffff;border-radius:14px;box-shadow:0 6px 30px rgba(0,0,0,0.08);overflow:hidden;">
                <div style="padding:20px 22px 6px 22px;">
                  <div class="text" style="font-size:18px;font-weight:700;margin:0 0 8px;">${safe(heading || subject) || (isFa ? "اعلان A1" : "A1 Notification")}</div>
                  <div class="text" style="font-size:14px;line-height:1.7;">${contentHtml || ""}</div>
                  <div style="margin:16px 0 6px;">
                    ${btn(primaryCtaUrl, primaryCtaLabel)}
                    ${secondaryCtaUrl && secondaryCtaLabel ? ` <span style="display:inline-block;width:8px;"></span> ${btn(secondaryCtaUrl, secondaryCtaLabel, "#555")} ` : ""}
                  </div>
                </div>
                <div style="border-top:1px solid #e9eef5;margin-top:12px;padding:16px 22px 20px 22px;">
                  <div class="muted" style="font-size:12px;line-height:1.8;color:#6b7280;">
                    ${isFa
                      ? `
                        <div style="margin-bottom:6px; font-weight:600;">درباره A1</div>
                        <div style="margin-bottom:8px;">A1 یک پلتفرم همکاری برای پروژه‌ها، فعالیت‌ها، مواد، ابزار و خدمات است. از شما دعوت می‌کنیم در این فضا فعال باشید، تجربه‌هایتان را به اشتراک بگذارید و با دیگران تعامل کنید.</div>
                        <div style="font-size:11px;color:#94a3b8;">این اعلان توسط A1 ارسال شده است. فعال بمانید، کارهای خود را به اشتراک بگذارید و با دیگران ارتباط بگیرید.</div>
                      `
                      : `
                        <div style="margin-bottom:6px; font-weight:600;">About A1</div>
                        <div style="margin-bottom:8px;">A1 is a collaboration platform for projects, activities, and resources. We invite you to be active, share your work, and engage with the community.</div>
                        <div style="font-size:11px;color:#94a3b8;">This notification was sent by A1. Stay active, share your work, and connect with others.</div>
                      `}
                  </div>
                </div>
              </td>
            </tr>
            <tr>
              <td style="text-align:center; padding:14px 6px; font-size:11px; color:#8a8f98;">
                ${isFa ? `© ${new Date().getFullYear()} A1 — کلیه حقوق محفوظ است` : `© ${new Date().getFullYear()} A1 — All rights reserved`}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
