# Seonbae authentication email templates

These files are the source for the hosted Supabase Auth templates. A change here
reaches users only after it is pasted into the Supabase dashboard
(Authentication > Emails).

| Supabase template | Subject | File |
| --- | --- | --- |
| Confirm signup | `[선배] 이메일 인증을 완료해 주세요 · Confirm your email` | `confirm-signup.html` |
| Magic link | `[선배] 일회용 인증번호 · Your one-time code` | `magic-link.html` |
| Reset password | `[선배] 비밀번호 재설정 안내 · Reset your password` | `reset-password.html` |

The templates use Supabase's `{{ .ConfirmationURL }}`, `{{ .Token }}`, and
`{{ .Email }}` variables. Keep the production dashboard copies synchronized
with these files. The magic-link template must show `{{ .Token }}` because
parent linking and billing re-verification accept either the numeric email OTP
or the one-time approval link.

Every template carries Korean first and English below. Supabase sends these
itself and does not know the reader's language, so both are always shown.
