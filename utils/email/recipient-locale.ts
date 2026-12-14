import "server-only";

import { createAdminClient } from "../supabase/admin";
import { parseLocale, type SiteLocale } from "../i18n/locale-routing";

// An email goes out while someone else is using the site (an admin, a cron job),
// so the reader's language has to be stored. It lives in the auth user's
// metadata, written at sign-up and refreshed at every sign-in.
export const EMAIL_LOCALE_KEY = "seonbae_locale";

/** The language to write to this account in. Korean when none was recorded. */
export async function recipientLocale(userId: string | null | undefined): Promise<SiteLocale> {
  if (!userId) return "ko";
  try {
    const { data } = await createAdminClient().auth.admin.getUserById(userId);
    return parseLocale(data.user?.user_metadata?.[EMAIL_LOCALE_KEY]) ?? "ko";
  } catch {
    return "ko";
  }
}

/** Best effort: a failed write must never block a sign-in. */
export async function rememberRecipientLocale(userId: string, locale: SiteLocale) {
  try {
    const admin = createAdminClient();
    const { data } = await admin.auth.admin.getUserById(userId);
    if (!data.user || data.user.user_metadata?.[EMAIL_LOCALE_KEY] === locale) return;
    await admin.auth.admin.updateUserById(userId, { user_metadata: { [EMAIL_LOCALE_KEY]: locale } });
  } catch (error) {
    console.error("[email locale]", { message: error instanceof Error ? error.message : "Unknown error" });
  }
}
