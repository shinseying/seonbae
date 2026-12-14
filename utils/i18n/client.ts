"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

export type SeonbaeLocale = "ko" | "en";

// The locale the server rendered with, read from the seonbae-lang cookie in the
// root layout. React uses the server snapshot for the hydration render too, so
// seeding it from the same cookie the browser will read is what keeps the first
// paint identical on both sides. Without it the server always said "ko" while
// an English reader's browser said "en", and every portal page that prints
// localised text threw a hydration mismatch.
export const ServerLocaleContext = createContext<SeonbaeLocale>("ko");

const STORAGE_KEY = "seonbae-lang";
const CHANGE_EVENT = "seonbae:language-change";

// The cookie is the site-wide choice (utils/i18n/locale-routing.ts); the
// localStorage copy covers browsers that block cookies.
function readLocale(): SeonbaeLocale {
  if (typeof window === "undefined") return "ko";
  const cookie = document.cookie.match(/(?:^|; )seonbae-lang=(ko|en)(?:;|$)/)?.[1];
  if (cookie === "en" || cookie === "ko") return cookie;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ko";
  } catch {
    return "ko";
  }
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) callback();
  };
  // Back can restore a page from memory, with the language it had then. Next
  // restores its own state on this event and drops a refresh already under way,
  // so wait for it to finish.
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) window.setTimeout(callback);
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onPageShow);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onPageShow);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

export function useSeonbaeLocale() {
  const serverLocale = useContext(ServerLocaleContext);
  return useSyncExternalStore(subscribe, readLocale, () => serverLocale);
}

/** API messages are Korean only, so an English reader gets the caller's line. */
export function localizeApiMessage(locale: SeonbaeLocale, value: unknown, ko: string, en: string) {
  if (typeof value === "string" && value.trim() && (locale === "ko" || !/[가-힣]/.test(value))) return value;
  return locale === "ko" ? ko : en;
}

export function setSeonbaeLocale(locale: SeonbaeLocale) {
  document.cookie = `${STORAGE_KEY}=${locale}; path=/; max-age=31536000; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`;
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // The active page still changes language when browser storage is blocked.
  }
  document.documentElement.lang = locale;
  document.documentElement.dataset.lang = locale;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
