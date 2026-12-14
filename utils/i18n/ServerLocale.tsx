"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ServerLocaleContext, useSeonbaeLocale, type SeonbaeLocale } from "./client";

// Carries the server's locale decision into the client tree so every
// useSeonbaeLocale() call hydrates against the same value the server printed.
export default function ServerLocaleProvider({
  locale,
  children,
}: {
  locale: SeonbaeLocale;
  children: ReactNode;
}) {
  return (
    <ServerLocaleContext.Provider value={locale}>
      <FollowLocale rendered={locale} />
      {children}
    </ServerLocaleContext.Provider>
  );
}

// Client text follows a language change at once (a toggle here or in another
// tab); text printed by the server does not. Fetch it again so one screen
// never holds both languages.
function FollowLocale({ rendered }: { rendered: SeonbaeLocale }) {
  const router = useRouter();
  const current = useSeonbaeLocale();
  useEffect(() => {
    if (current === rendered) return;
    document.documentElement.lang = current;
    document.documentElement.dataset.lang = current;
    router.refresh();
  }, [current, rendered, router]);
  return null;
}
