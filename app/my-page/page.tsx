import { redirect } from "next/navigation";
import { serverText } from "../../utils/i18n/server";
import { createClient } from "../../utils/supabase/server";
import MyPageClient, { type MyPageProfile } from "./MyPageClient";

export const dynamic = "force-dynamic";

export default async function MyPage() {
  const supabase = await createClient();
  const { text: l } = await serverText();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select(
      "full_name,email,phone,role,created_at,privacy_consent_version,privacy_consented_at,terms_version,terms_agreed_at",
    )
    .eq("id", user.id)
    .single();

  const data: MyPageProfile = {
    name:
      profile?.full_name ||
      user.user_metadata?.full_name ||
      user.email?.split("@")[0] ||
      l("사용자", "Member"),
    email: profile?.email || user.email || "",
    phone: profile?.phone || null,
    role:
      profile?.role === "admin"
        ? "admin"
        : profile?.role === "tutor"
          ? "tutor"
          : profile?.role === "parent"
            ? "parent"
            : "student",
    createdAt: profile?.created_at || user.created_at,
    privacyVersion: profile?.privacy_consent_version || null,
    privacyConsentedAt: profile?.privacy_consented_at || null,
    termsVersion: profile?.terms_version || null,
    termsAgreedAt: profile?.terms_agreed_at || null,
  };

  return <MyPageClient profile={data} />;
}
