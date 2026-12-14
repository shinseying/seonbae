import "server-only";
import type { SiteLocale } from "../i18n/locale-routing";
import { actionButton, detailTable, emailShell, noteBlock } from "./layout";

type ConsultationScheduledEmail = {
  consultationId: number;
  name: string;
  email: string;
  title: string;
  topic: string;
  sessionDate: string;
  startsAt: string;
  durationMinutes: number;
  joinUrl: string | null;
  hasAccount: boolean;
  portalUrl: string;
  signupUrl: string;
  locale: SiteLocale;
};

function picker(input: ConsultationScheduledEmail) {
  return (ko: string, en: string) => (input.locale === "en" ? en : ko);
}

// Sent when an admin confirms a parent consultation. A consultation can be
// booked for someone with no account, so this mail carries the Zoom link on its
// own and explains that signing up with the same address surfaces it in the
// portal.
export async function sendConsultationScheduledEmail(input: ConsultationScheduledEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ADMISSIONS_FROM_EMAIL;
  if (!apiKey || !from) throw new Error("Consultation email delivery is not configured.");

  const when = formatWhen(input.sessionDate, input.startsAt, input.locale);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `seonbae-consultation-scheduled-${input.consultationId}`,
    },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject: picker(input)(`[선배] 보호자 상담이 확정되었습니다 · ${when}`, `[Seonbae] Your consultation is confirmed · ${when}`),
      html: html(input, when),
      text: plain(input, when),
      tags: [{ name: "workflow", value: "consultation_scheduled" }],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Consultation scheduled email failed (${response.status}): ${detail}`);
  }
}

function html(input: ConsultationScheduledEmail, when: string) {
  const l = picker(input);
  const accountNote = input.hasAccount
    ? l("포털에 로그인하시면 상담 일정과 입장 링크를 언제든 확인하실 수 있습니다.", "Log in to the portal at any time to see the schedule and the join link.")
    : l("아직 계정이 없으셔도 아래 링크로 참여하실 수 있습니다. 같은 이메일 주소로 가입하시면 이 상담이 포털에 자동으로 표시됩니다.", "You can join with the link below without an account. If you sign up with this email address, the consultation appears in your portal automatically.");

  return emailShell({
    eyebrow: l("보호자 상담", "Consultation"),
    heading: l(`${input.name} 님, 보호자 상담이 확정되었습니다.`, `${input.name}, your consultation is confirmed.`),
    body:
      detailTable([
        [l("일시", "When"), when],
        [l("상담 시간", "Length"), l(`${input.durationMinutes}분`, `${input.durationMinutes} minutes`)],
        [l("상담 주제", "Topic"), input.topic],
        [l("상담 제목", "Title"), input.title],
      ])
      + noteBlock(l("안내", "Good to know"), accountNote)
      + (input.joinUrl ? actionButton(input.joinUrl, l("Zoom 상담 입장", "Join on Zoom")) : "")
      + actionButton(input.hasAccount ? input.portalUrl : input.signupUrl, input.hasAccount ? l("포털에서 보기", "Open the portal") : l("계정 만들기", "Create an account")),
    footnote: l("일정 변경이 필요하시면 이 메일에 답장해 주세요.", "Reply to this email if you need to change the time."),
  });
}

function plain(input: ConsultationScheduledEmail, when: string) {
  const l = picker(input);
  return [
    l(`${input.name} 님, 보호자 상담이 확정되었습니다.`, `${input.name}, your consultation is confirmed.`),
    `${l("일시", "When")}: ${when}`,
    l(`상담 시간: ${input.durationMinutes}분`, `Length: ${input.durationMinutes} minutes`),
    `${l("상담 주제", "Topic")}: ${input.topic}`,
    input.joinUrl ? `${l("Zoom 입장", "Join on Zoom")}: ${input.joinUrl}` : "",
    input.hasAccount
      ? `${l("포털", "Portal")}: ${input.portalUrl}`
      : `${l("같은 이메일로 가입하시면 포털에서도 확인하실 수 있습니다", "Sign up with this email address to see it in the portal too")}: ${input.signupUrl}`,
  ].filter(Boolean).join("\n");
}

function formatWhen(sessionDate: string, startsAt: string, locale: SiteLocale) {
  const date = new Date(`${sessionDate}T${startsAt}:00+09:00`);
  if (Number.isNaN(date.getTime())) return `${sessionDate} ${startsAt}`;
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ko-KR", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Seoul",
    // An English reader may not be in Korea, so the zone is spelled out.
    ...(locale === "en" ? { timeZoneName: "short" as const } : {}),
  }).format(date);
}
