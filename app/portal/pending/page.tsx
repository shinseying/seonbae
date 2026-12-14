import Link from "next/link";
import { redirect } from "next/navigation";
import { serverText } from "../../../utils/i18n/server";
import { createClient } from "../../../utils/supabase/server";
import { resolvePortalDestination } from "../../../utils/auth/portal-destination";
import PendingLogoutButton from "./PendingLogoutButton";
import ResubmitForm from "./ResubmitForm";
import styles from "./pending.module.css";

export const dynamic = "force-dynamic";

export default async function PendingAccountPage() {
  const supabase = await createClient();
  const { text: l, locale } = await serverText();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name,email,role,account_status")
    .eq("id", user.id)
    .single();

  const destination = await resolvePortalDestination(user.id, profile);
  if (destination !== "/portal/pending") redirect(destination);

  const { data: request } = await supabase
    .from("account_creation_requests")
    .select("requested_role,status,acceptance_letter_name,created_at,review_note,resubmitted_at")
    .eq("user_id", user.id)
    .maybeSingle();

  const role = request?.requested_role || profile?.role || "student";
  // needs_info is a 보완 요청 the applicant can answer here. rejected is final.
  const needsInfo = profile?.account_status === "needs_info" || request?.status === "needs_info";
  const rejected = !needsInfo && (profile?.account_status === "rejected" || request?.status === "rejected");
  const decided = needsInfo || rejected;

  return (
    <main className={styles.page}>
      <header>
        <Link href="/" aria-label={l("선배 홈", "Seonbae home")}>
          <img src="/logo.png" alt="" width="40" height="40" />
          <span><b>Seonbae</b><small>ACCOUNT REVIEW</small></span>
        </Link>
        <PendingLogoutButton />
      </header>
      <section className={styles.card}>
        <p>{needsInfo ? "REVIEW UPDATE" : rejected ? "REVIEW RESULT" : "ADMISSIONS REVIEW"}</p>
        <h1>{needsInfo ? l("추가 확인이 필요합니다.", "We need a little more from you.") : rejected ? l("가입이 승인되지 않았습니다.", "Your account was not approved.") : l("가입 심사가 진행 중입니다.", "Your account is under review.")}</h1>
        <span>
          {needsInfo
            ? l("심사팀 메모를 확인하고 아래에서 필요한 서류를 제출해 주세요. 제출하면 심사가 이어집니다.", "Read the note from our review team and submit the documents below. The review continues once you submit them.")
            : rejected
              ? l("이번 가입 신청은 승인되지 않았습니다. 궁금한 점은 아래 이메일로 문의해 주세요.", "This application was not approved. If you have questions, email us at the address below.")
              : request?.resubmitted_at
                ? l("보완 서류가 접수되었습니다. 선배 팀이 다시 확인하고 있습니다.", "We received your additional documents and are reviewing them.")
                : role === "tutor"
                  ? l("학교 이메일과 제출 서류를 선배 팀이 확인하고 있습니다.", "Our team is checking your university email and documents.")
                  : l("이메일 인증은 완료되었습니다. 선배 팀이 가입 정보를 확인하고 있습니다.", "Your email is verified. Our team is checking your sign-up details.")}
        </span>
        <dl>
          <div><dt>{l("신청자", "Applicant")}</dt><dd>{profile?.full_name || profile?.email || user.email}</dd></div>
          <div><dt>{l("계정 유형", "Account type")}</dt><dd>{roleLabel(role, locale)}</dd></div>
          <div><dt>{l("이메일", "Email")}</dt><dd>{profile?.email || user.email}</dd></div>
          {role === "tutor" && <div><dt>{l("제출 문서", "Documents")}</dt><dd>{request?.acceptance_letter_name || l("학적증명서 확인 중", "Checking proof of enrolment")}</dd></div>}
          <div><dt>{l("접수일", "Received")}</dt><dd>{request?.created_at ? formatDate(request.created_at, locale) : l("이메일 인증 후 접수", "After email verification")}</dd></div>
          <div><dt>{l("상태", "Status")}</dt><dd className={decided ? styles.rejected : styles.pending}>{needsInfo ? l("보완 요청", "More information needed") : rejected ? l("반려", "Not approved") : l("검토 중", "In review")}</dd></div>
        </dl>
        {decided && request?.review_note && <aside><b>{l("심사팀 메모", "Note from the review team")}</b><p>{request.review_note}</p></aside>}
        {needsInfo && <ResubmitForm />}
        <small>{l("문의: admissions@seonbaetutor.com으로 연락해 주세요.", "Questions? Please email us at admissions@seonbaetutor.com.")}</small>
      </section>
    </main>
  );
}

function roleLabel(role: string, locale: "ko" | "en") {
  if (role === "parent") return locale === "ko" ? "보호자" : "Parent";
  if (role === "tutor") return locale === "ko" ? "튜터" : "Tutor";
  return locale === "ko" ? "학생" : "Student";
}

function formatDate(value: string, locale: "ko" | "en") {
  return new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: "long", day: "numeric" }).format(new Date(value));
}
