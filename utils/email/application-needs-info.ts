import "server-only";
import type { SiteLocale } from "../i18n/locale-routing";
import { actionButton, emailShell, escapeHtml, noteBlock } from "./layout";

export type ApplicationNeedsInfoEmail = {
  requestId: number;
  reviewedAt: string;
  to: string;
  name: string;
  note: string;
  portalUrl: string;
  locale: SiteLocale;
};

// Tells the applicant what the admissions team asked for. Without it, they only
// learn about a 보완 요청 by logging in.
export async function sendApplicationNeedsInfoEmail(input: ApplicationNeedsInfoEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ADMISSIONS_FROM_EMAIL;
  if (!apiKey || !from) throw new Error("Application email delivery is not configured.");

  const l = (ko: string, en: string) => (input.locale === "en" ? en : ko);
  const heading = l("가입 심사에 보완이 필요합니다.", "We need a little more for your review.");
  const explanation = l(
    `${input.name}님, 아래 심사팀 메모를 확인하고, 로그인한 뒤 필요한 서류를 올려 다시 제출해 주세요. 제출하면 심사가 이어집니다.`,
    `Hello ${input.name}, please read the note from our review team below, then log in and submit the documents it asks for. The review continues once you submit them.`,
  );
  const noteTitle = l("심사팀 메모", "Note from the review team");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `seonbae-application-needs-info-${input.requestId}-${Date.parse(input.reviewedAt)}`.slice(0, 255),
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      reply_to: "admissions@seonbaetutor.com",
      subject: l("[선배] 가입 심사 보완 요청", "[Seonbae] More information needed for your application"),
      html: emailShell({
        eyebrow: l("가입 심사", "Application review"),
        heading,
        body: `<p style="margin:0">${escapeHtml(explanation)}</p>`
          + noteBlock(noteTitle, input.note)
          + actionButton(input.portalUrl, l("로그인하고 서류 제출하기", "Log in and submit documents")),
        footnote: l("문의는 admissions@seonbaetutor.com으로 보내 주세요.", "Questions? Email us at admissions@seonbaetutor.com."),
      }),
      text: [heading, explanation, `${noteTitle}:\n${input.note}`, input.portalUrl].join("\n\n"),
      tags: [{ name: "workflow", value: "application_needs_info" }],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Application email failed (${response.status}): ${detail}`);
  }
}
