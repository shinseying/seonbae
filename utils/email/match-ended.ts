import "server-only";
import type { SiteLocale } from "../i18n/locale-routing";
import { actionButton, detailTable, emailShell, escapeHtml } from "./layout";

export type MatchEndedEmail = {
  eventKey: string;
  to: string;
  name: string;
  audience: "student" | "parent" | "tutor";
  classroomTitle: string;
  studentName: string;
  tutorName: string;
  endedAt: string;
  availableUntil: string;
  cancelledLessons: number;
  portalUrl: string;
  locale: SiteLocale;
};

// One mail per person, so no one sees another family's or the tutor's
// address. The end reason stays with the admin: it may be something one side
// wrote about the other.
export async function sendMatchEndedEmail(input: MatchEndedEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ADMISSIONS_FROM_EMAIL;
  if (!apiKey || !from) throw new Error("Match-ended email delivery is not configured.");

  const l = (ko: string, en: string) => (input.locale === "en" ? en : ko);
  const endedOn = longDate(input.endedAt, input.locale);
  const keptUntil = longDate(input.availableUntil, input.locale);
  const forFamily = input.audience !== "tutor";
  const heading = forFamily
    ? l(`${input.tutorName} 선배와의 매칭이 종료되었습니다.`, `Your match with ${input.tutorName} has ended.`)
    : l(`${input.studentName} 학생과의 매칭이 종료되었습니다.`, `Your match with ${input.studentName} has ended.`);
  const rows: Array<[string, string]> = [
    [l("교실", "Classroom"), input.classroomTitle],
    [forFamily ? l("튜터", "Tutor") : l("학생", "Student"), forFamily ? input.tutorName : input.studentName],
    [l("종료일", "Ended on"), endedOn],
    [l("취소된 예정 수업", "Upcoming lessons cancelled"), l(`${input.cancelledLessons}건`, String(input.cancelledLessons))],
  ];
  if (forFamily) rows.push([l("기록 보관", "Records kept until"), l(`${keptUntil}까지`, keptUntil)]);

  const explanation = forFamily
    ? l(
        `${input.name}님, 예정되어 있던 수업과 Zoom 회의는 취소되었습니다. 지난 수업, 숙제와 피드백은 ${keptUntil}까지 내 교실에서 볼 수 있고, ‘기록 전체 내려받기 (ZIP)’로 저장할 수 있습니다. 그 뒤에는 기록과 파일이 삭제됩니다.`,
        `Hello ${input.name}, the upcoming lessons and Zoom meetings have been cancelled. You can still see past lessons, homework and feedback in My classrooms until ${keptUntil}, and save them there as a ZIP file. After that, the records and files are deleted.`,
      )
    : l(
        `${input.name}님, 예정되어 있던 수업과 Zoom 회의는 취소되었고, 이 교실은 내 교실 목록에서 빠졌습니다. 교실 자리는 새 매칭에 다시 쓸 수 있습니다.`,
        `Hello ${input.name}, the upcoming lessons and Zoom meetings have been cancelled, and this classroom is no longer in your list. The seat is free for a new match.`,
      );

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `seonbae-match-ended-${input.eventKey}`.slice(0, 255),
    },
    body: JSON.stringify({
      from,
      to: [input.to],
      subject: l(`[선배] 매칭 종료 안내 · ${input.classroomTitle}`, `[Seonbae] Your match has ended · ${input.classroomTitle}`),
      html: emailShell({
        eyebrow: l("교실", "Classroom"),
        heading,
        body: `<p style="margin:0 0 16px">${escapeHtml(explanation)}</p>`
          + detailTable(rows)
          + actionButton(input.portalUrl, forFamily ? l("내 교실에서 기록 보기", "See the records") : l("튜터 포털 열기", "Open the tutor portal")),
        footnote: l("문의가 있으면 이 메일에 회신하지 말고 admissions@seonbaetutor.com으로 연락해 주세요.", "Please do not reply to this email. For questions, write to admissions@seonbaetutor.com."),
      }),
      text: [
        heading,
        explanation,
        ...rows.map(([label, value]) => `${label}: ${value}`),
        input.portalUrl,
      ].join("\n"),
      tags: [{ name: "workflow", value: "match_ended" }],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Match-ended email failed (${response.status}): ${detail}`);
  }
}

function longDate(value: string, locale: SiteLocale) {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ko-KR", { timeZone: "Asia/Seoul", dateStyle: "long" }).format(new Date(value));
}
