import "server-only";

import type { SiteLocale } from "../i18n/locale-routing";
import { codeBlock, emailShell } from "./layout";

type LoginVerificationEmail = {
  email: string;
  code: string;
  expiresAt: number;
  userId: string;
  locale: SiteLocale;
};

export async function sendLoginVerificationEmail(input: LoginVerificationEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.ADMISSIONS_FROM_EMAIL;
  if (!apiKey || !from) throw new Error("Login verification email is not configured.");
  const l = (ko: string, en: string) => (input.locale === "en" ? en : ko);

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `seonbae-login-${input.userId}-${input.expiresAt}`,
    },
    body: JSON.stringify({
      from,
      to: [input.email],
      subject: l(`[선배] 로그인 인증 코드 ${input.code}`, `[Seonbae] Your login code is ${input.code}`),
      html: emailShell({
        eyebrow: l("로그인 인증", "Secure login"),
        heading: l("로그인 인증 코드를 확인해 주세요.", "Here is your login code."),
        body: codeBlock(l("인증 코드", "Login code"), input.code)
          + `<p style="margin:18px 0 0;font-size:14px;line-height:1.65">${l("이 코드는 10분 동안 유효합니다. 본인이 요청하지 않았다면 비밀번호를 변경하고 admissions@seonbaetutor.com으로 알려 주세요.", "This code works for 10 minutes. If you did not ask for it, change your password and let us know at admissions@seonbaetutor.com.")}</p>`,
        footnote: l("선배 포털 로그인 화면에 이 코드를 입력해 주세요.", "Enter this code on the Seonbae login screen."),
      }),
      text: [
        l("선배 포털 로그인 인증 코드", "Seonbae login code"),
        input.code,
        l("이 코드는 10분 동안 유효합니다.", "This code works for 10 minutes."),
        l("본인이 요청하지 않았다면 admissions@seonbaetutor.com으로 알려 주세요.", "If you did not ask for it, let us know at admissions@seonbaetutor.com."),
      ].join("\n"),
      tags: [{ name: "workflow", value: "login_verification" }],
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`Login verification email failed (${response.status}): ${detail}`);
  }
}
