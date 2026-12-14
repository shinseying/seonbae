import "server-only";
import type { SiteLocale } from "../i18n/locale-routing";
import { actionButton, detailTable, emailShell, noteBlock } from "./layout";

type BookingEmail = {
  bookingId: number;
  tutorName: string;
  tutorEmail: string;
  name: string;
  email: string;
  phone?: string | null;
  subject?: string | null;
  preferredDay?: string | null;
  preferredTime?: string | null;
  note?: string | null;
  portalUrl: string;
  // The same booking is mailed twice: once to the admin when it arrives, once
  // to the tutor when the admin forwards it. Resend rejects a reused
  // idempotency key whose payload changed, so the purpose is part of the key.
  purpose: "admin" | "tutor";
  // The admin copy is always Korean.
  locale?: SiteLocale;
};

function picker(input: BookingEmail) {
  return (ko: string, en: string) => (input.locale === "en" ? en : ko);
}

const DAY_LABELS: Record<string, [string, string]> = {
  mon: ["월요일", "Monday"], tue: ["화요일", "Tuesday"], wed: ["수요일", "Wednesday"], thu: ["목요일", "Thursday"],
  fri: ["금요일", "Friday"], sat: ["토요일", "Saturday"], sun: ["일요일", "Sunday"],
};

// The admin receives the intake copy first; the tutor receives a second copy
// only after the admin forwards the request.
export async function sendBookingEmail(input: BookingEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ADMISSIONS_FROM_EMAIL;
  if (!apiKey || !from) throw new Error("Booking email delivery is not configured.");

  const l = picker(input);
  const day = input.preferredDay ? DAY_LABELS[input.preferredDay] : null;
  const slot = input.preferredDay
    ? `${day ? l(...day) : input.preferredDay} ${input.preferredTime || ""}`.trim()
    : l("지정 없음", "Not specified");

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `seonbae-booking-${input.purpose}-${input.bookingId}`,
    },
    body: JSON.stringify({
      from,
      to: [input.tutorEmail],
      reply_to: input.email,
      subject: l(`[선배] 새 매칭 요청 · ${input.name}`, `[Seonbae] New match request · ${input.name}`),
      html: html(input, slot),
      text: plain(input, slot),
      tags: [{ name: "workflow", value: "lesson_booking" }],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Booking email failed (${response.status}): ${detail}`);
  }
}

function html(input: BookingEmail, slot: string) {
  const l = picker(input);
  const rows: Array<[string, string]> = [
    [l("이름", "Name"), input.name],
    [l("이메일", "Email"), input.email],
  ];
  if (input.phone) rows.push([l("연락처", "Phone"), input.phone]);
  if (input.subject) rows.push([l("과목", "Subject"), input.subject]);
  rows.push([l("희망 시간", "Preferred time"), slot]);

  return emailShell({
    eyebrow: l("매칭 요청", "Match request"),
    heading: input.purpose === "admin"
      ? `${input.tutorName}에게 보낸 새 매칭 요청입니다.`
      : l(`${input.tutorName} 선배님, 매칭 요청이 도착했습니다.`, `${input.tutorName}, you have a new match request.`),
    body: detailTable(rows)
      + (input.note ? noteBlock(l("전하고 싶은 내용", "Message"), input.note) : "")
      + actionButton(input.portalUrl, input.purpose === "admin" ? "관리자 포털에서 보기" : l("튜터 포털에서 보기", "Open the tutor portal")),
  });
}

function plain(input: BookingEmail, slot: string) {
  const l = picker(input);
  return [
    input.purpose === "admin"
      ? `${input.tutorName}에게 보낸 새 매칭 요청입니다.`
      : l(`${input.tutorName} 선배님, 새 매칭 요청이 도착했습니다.`, `${input.tutorName}, you have a new match request.`),
    `${l("이름", "Name")}: ${input.name}`,
    `${l("이메일", "Email")}: ${input.email}`,
    input.phone ? `${l("연락처", "Phone")}: ${input.phone}` : "",
    input.subject ? `${l("과목", "Subject")}: ${input.subject}` : "",
    `${l("희망 시간", "Preferred time")}: ${slot}`,
    input.note ? `${l("메모", "Message")}: ${input.note}` : "",
    `${input.purpose === "admin" ? "관리자 포털" : l("튜터 포털", "Tutor portal")}: ${input.portalUrl}`,
  ].filter(Boolean).join("\n");
}
