export function chooseLocaleForUser(user) {
  const fromUser = [
    user?.locale,
    user?.language,
    user?.lang,
    user?.uiLanguage,
    user?.preferredLanguage,
  ].find((v) => typeof v === "string" && v.trim());
  const envFallback =
    process.env.EMAIL_DEFAULT_LOCALE ||
    process.env.SITE_LANG ||
    process.env.DEFAULT_LOCALE ||
    "en";
  return String(fromUser || envFallback).toLowerCase();
}
