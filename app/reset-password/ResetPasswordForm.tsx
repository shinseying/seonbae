"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getPasswordChecks,
  getPasswordPolicyError,
  PASSWORD_ALLOWED_SYMBOLS,
} from "../../utils/auth/password";
import { usePortalText } from "../portal/PortalLocale";
import styles from "./reset.module.css";

export default function ResetPasswordForm() {
  const router = useRouter();
  const { text: l, apiText } = usePortalText();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const checks = useMemo(() => getPasswordChecks(password), [password]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const passwordError = getPasswordPolicyError(password);
    if (passwordError) {
      setMessage(l(passwordError, "Your password does not meet every requirement below."));
      return;
    }
    if (password !== confirmation) {
      setMessage(l("새 비밀번호가 서로 일치하지 않습니다.", "The new passwords do not match."));
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/auth/update-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(apiText(result.error, "비밀번호를 변경하지 못했습니다.", "Your password could not be changed. Please try again."));
        return;
      }

      router.replace(result.destination || "/portal");
      router.refresh();
    } catch {
      setMessage(l("요청을 처리하지 못했습니다. 네트워크 연결을 확인해 주세요.", "We could not process your request. Check your connection."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label={l("선배 홈", "Seonbae home")}>
          <img src="/logo.png" alt="" width="40" height="40" />
          <span>{l("선배", "Seonbae")}</span>
        </Link>
        <Link href="/login">{l("로그인으로 돌아가기", "Back to log in")} ↗</Link>
      </header>

      <section className={styles.stage}>
        <div className={styles.copy}>
          <p>ACCOUNT RECOVERY</p>
          <h1>{l("새 비밀번호를", "Set a new")}<br />{l("설정해 주세요.", "password.")}</h1>
          <span>
            {l(
              "이 링크로 확인된 계정에 새 비밀번호를 적용합니다. 다른 서비스에서 사용한 비밀번호는 피하고, 가능하면 비밀번호 관리자를 이용해 주세요.",
              "The new password applies to the account this link confirmed. Avoid passwords you use elsewhere, and use a password manager if you can.",
            )}
          </span>
        </div>
        <form className={styles.card} onSubmit={handleSubmit}>
          <div>
            <h2>{l("비밀번호 변경", "Change password")}</h2>
            <p>{l("아래 조건을 모두 충족해야 합니다.", "It must meet every requirement below.")}</p>
          </div>
          <label>
            <span>{l("새 비밀번호", "New password")}</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          <ul className={styles.checks} aria-live="polite">
            <li data-valid={checks.length}>{l("12자 이상", "At least 12 characters")}</li>
            <li data-valid={checks.lower && checks.upper}>{l("영문 소문자와 대문자", "Lowercase and uppercase letters")}</li>
            <li data-valid={checks.number}>{l("숫자", "A number")}</li>
            <li data-valid={checks.symbol}>{l("특수문자", "A symbol")}</li>
            <li data-valid={checks.allowed}>{l("공백 없이 허용된 문자만 사용", "No spaces, allowed characters only")}</li>
          </ul>
          <div className={styles.allowedSymbols}>
            <span>{l("허용 특수문자", "Allowed symbols")}</span>
            <code>{PASSWORD_ALLOWED_SYMBOLS}</code>
          </div>
          <label>
            <span>{l("새 비밀번호 확인", "Confirm new password")}</span>
            <input
              type="password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
            />
          </label>
          {message && <p className={styles.message} role="status">{message}</p>}
          <button type="submit" disabled={busy}>
            <span>{busy ? l("변경 중...", "Changing...") : l("비밀번호 변경", "Change password")}</span>
            <span aria-hidden="true">↗</span>
          </button>
        </form>
      </section>
    </main>
  );
}
