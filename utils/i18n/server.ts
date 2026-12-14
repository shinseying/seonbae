import { cookies } from "next/headers";
import { LOCALE_COOKIE, parseLocale } from "./locale-routing";

/** Korean/English picker for server components, from the cookie the client reads. */
export async function serverText() {
  const locale = parseLocale((await cookies()).get(LOCALE_COOKIE)?.value) ?? "ko";
  return { locale, text: (ko: string, en: string) => (locale === "ko" ? ko : en) };
}
