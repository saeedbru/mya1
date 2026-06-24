// Robust YYYY-MM-DD formatter for consistent, international-friendly dates.
// - Accepts Date or any date-like string
// - Avoids timezone off-by-one by normalizing with timezone offset
// - Returns empty string on invalid inputs

export function toYmd(raw) {
  if (!raw) return "";
  const s = String(raw);
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // ISO string with time component
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 10);
  const d = raw instanceof Date ? raw : new Date(raw);
  if (isNaN(d.getTime())) return "";
  const tzAdjusted = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return tzAdjusted.toISOString().slice(0, 10);
}

// Returns a compact relative time string like:
// - ">= 1 year": "2y 3mo ago"
// - "< 1 year and >= 1 month": "5mo ago"
// - "< 1 month and >= 1 day": "12d ago"
// - "< 1 day and >= 1 hour": "4h ago"
// - "< 1 hour and >= 1 minute": "15m ago"
// - "< 1 minute": "30s ago"
export function timeAgoShort(from, now = new Date()) {
  if (!from) return "";
  const d = from instanceof Date ? from : new Date(from);
  if (isNaN(d.getTime())) return "";
  const n = now instanceof Date ? now : new Date(now);
  if (isNaN(n.getTime())) return "";
  if (n.getTime() <= d.getTime()) return "0s ago";

  // Calendar-based years and months
  let years = n.getFullYear() - d.getFullYear();
  let months = n.getMonth() - d.getMonth();
  let days = n.getDate() - d.getDate();
  if (days < 0) {
    months -= 1;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  if (years >= 1) {
    // show years and remaining months
    const y = years;
    const mo = months;
    return mo > 0 ? `${y}y ${mo}mo ago` : `${y}y ago`;
  }
  if (months >= 1) {
    return `${months}mo ago`;
  }

  // Sub-month: use precise seconds diff for d/h/m/s
  const diffMs = Math.max(0, n.getTime() - d.getTime());
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  return `${day}d ago`;
}

// Convert ASCII digits to Persian digits
function toPersianDigits(input) {
  const map = {
    0: "۰",
    1: "۱",
    2: "۲",
    3: "۳",
    4: "۴",
    5: "۵",
    6: "۶",
    7: "۷",
    8: "۸",
    9: "۹",
  };
  return String(input).replace(/[0-9]/g, (d) => map[d] || d);
}

function timeAgoFa(from, now = new Date(), t = null) {
  if (!from) return "";
  const d = from instanceof Date ? from : new Date(from);
  if (isNaN(d.getTime())) return "";
  const n = now instanceof Date ? now : new Date(now);
  if (isNaN(n.getTime())) return "";
  const notFuture = n.getTime() - d.getTime();

  // If no translation function provided, use hardcoded Persian (fallback)
  if (!t) {
    if (notFuture <= 0) return "۰ ثانیه پیش";

    // Calendar-based years and months
    let years = n.getFullYear() - d.getFullYear();
    let months = n.getMonth() - d.getMonth();
    let dayDelta = n.getDate() - d.getDate();
    if (dayDelta < 0) months -= 1;
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    if (years >= 1) {
      const y = toPersianDigits(years);
      const mo = months > 0 ? ` و ${toPersianDigits(months)} ماه` : "";
      return `${y} سال${mo} پیش`;
    }
    if (months >= 1) {
      return `${toPersianDigits(months)} ماه پیش`;
    }

    const diffMs = Math.max(0, n.getTime() - d.getTime());
    const sec = Math.floor(diffMs / 1000);
    if (sec < 60) return `${toPersianDigits(sec)} ثانیه پیش`;
    const min = Math.floor(sec / 60);
    if (min < 60) return `${toPersianDigits(min)} دقیقه پیش`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${toPersianDigits(hr)} ساعت پیش`;
    const day = Math.floor(hr / 24);
    return `${toPersianDigits(day)} روز پیش`;
  }

  // Use i18n translations when available
  if (notFuture <= 0) return t("timeAgoZeroSeconds");

  // Calendar-based years and months
  let years = n.getFullYear() - d.getFullYear();
  let months = n.getMonth() - d.getMonth();
  let dayDelta = n.getDate() - d.getDate();
  if (dayDelta < 0) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  if (years >= 1) {
    const y = toPersianDigits(years);
    if (months > 0) {
      const mo = toPersianDigits(months);
      if (years === 1 && months === 1)
        return t("timeAgoYearAndMonth", { years: y, months: mo });
      if (years === 1 && months > 1)
        return t("timeAgoYearAndMonths", { years: y, months: mo });
      if (years > 1 && months === 1)
        return t("timeAgoYearsAndMonth", { years: y, months: mo });
      return t("timeAgoYearsAndMonths", { years: y, months: mo });
    }
    return years === 1
      ? t("timeAgoYear", { count: y })
      : t("timeAgoYears", { count: y });
  }

  if (months >= 1) {
    const mo = toPersianDigits(months);
    return months === 1
      ? t("timeAgoMonth", { count: mo })
      : t("timeAgoMonths", { count: mo });
  }

  const diffMs = Math.max(0, n.getTime() - d.getTime());
  const sec = Math.floor(diffMs / 1000);
  if (sec < 60) {
    const s = toPersianDigits(sec);
    return sec === 1
      ? t("timeAgoSecond", { count: s })
      : t("timeAgoSeconds", { count: s });
  }

  const min = Math.floor(sec / 60);
  if (min < 60) {
    const m = toPersianDigits(min);
    return min === 1
      ? t("timeAgoMinute", { count: m })
      : t("timeAgoMinutes", { count: m });
  }

  const hr = Math.floor(min / 60);
  if (hr < 24) {
    const h = toPersianDigits(hr);
    return hr === 1
      ? t("timeAgoHour", { count: h })
      : t("timeAgoHours", { count: h });
  }

  const day = Math.floor(hr / 24);
  const dy = toPersianDigits(day);
  return day === 1
    ? t("timeAgoDay", { count: dy })
    : t("timeAgoDays", { count: dy });
}

// Locale-aware relative time display
export function timeAgoDisplay(
  from,
  locale = "en",
  now = new Date(),
  t = null
) {
  const loc = String(locale || "en").toLowerCase();
  if (loc.startsWith("fa")) return timeAgoFa(from, now, t);
  return timeAgoShort(from, now);
}

// Normalize a date-like value to a UTC-based Date representing the intended local calendar day.
function normalizeToUtcDate(raw) {
  if (!raw) return null;
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return new Date(raw.getTime() - raw.getTimezoneOffset() * 60000);
  }
  const s = String(raw);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    // Treat as YYYY-MM-DD local day -> construct UTC midnight to avoid TZ shift
    const [y, m, d] = s.split("-").map((x) => parseInt(x, 10));
    return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  }
  const d = new Date(raw);
  if (isNaN(d.getTime())) return null;
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000);
}

// Locale-aware display date: Jalali for 'fa*', otherwise ISO YYYY-MM-DD
export function toDisplayDate(raw, locale = "en") {
  const dt = normalizeToUtcDate(raw);
  if (!dt) return "";
  const loc = String(locale || "en").toLowerCase();
  if (loc.startsWith("fa")) {
    try {
      return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        timeZone: "UTC",
      }).format(dt);
    } catch (_) {
      // Fallback to ISO if Intl not supported
      return toYmd(raw);
    }
  }
  return toYmd(raw);
}
