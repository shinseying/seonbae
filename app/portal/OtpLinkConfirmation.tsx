"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePortalText } from "./PortalLocale";
import styles from "./parent.module.css";

export default function OtpLinkConfirmation({
  challenge,
  mode,
}: {
  challenge: string;
  mode: "billing" | "family";
}) {
  const router = useRouter();
  const { text: l, apiText } = usePortalText();
  const [status, setStatus] = useState<"checking" | "invalid" | "done" | "failed">("checking");
  const [apiError, setApiError] = useState("");
  const failed = status === "invalid" || status === "failed";

  useEffect(() => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const accessToken = fragment.get("access_token");
    if (!accessToken || !challenge) {
      setStatus("invalid");
      return;
    }

    let active = true;
    fetch("/api/billing-access/complete", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessToken, challenge }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "");
        if (!active) return;
        setStatus("done");
        window.history.replaceState(null, "", window.location.pathname);
        window.setTimeout(() => {
          router.replace("/portal/billing");
          router.refresh();
        }, 700);
      })
      .catch((error: Error) => {
        if (!active) return;
        setApiError(error.message);
        setStatus("failed");
      });
    return () => {
      active = false;
    };
  }, [challenge, mode, router]);

  const heading = {
    checking: l("일회용 링크를 확인하고 있습니다.", "Checking your one-time link."),
    invalid: l("인증 링크가 올바르지 않거나 만료되었습니다.", "This link is invalid or has expired."),
    done: mode === "billing"
      ? l("결제 내역 잠금이 해제되었습니다.", "Your billing details are unlocked.")
      : l("학생 계정 연결이 승인되었습니다.", "The student account is now linked."),
    failed: apiText(apiError, "인증을 완료하지 못했습니다.", "We could not complete the verification."),
  }[status];

  return (
    <main className={styles.confirmPage}>
      <section className={styles.confirmCard}>
        <img src="/logo.png" alt="" width="58" height="58" />
        <span>{failed ? l("확인 필요", "Action needed") : l("보안 확인", "Security check")}</span>
        <h1>{heading}</h1>
        <p>
          {failed
            ? l("요청한 브라우저에서 새 인증번호나 승인 링크를 받아 주세요.", "Request a new code or link from the browser you started in.")
            : l("잠시 후 보호자 포털로 이동합니다.", "Taking you to the parent portal shortly.")}
        </p>
        {failed && <Link href="/portal/billing">{l("포털로 돌아가기", "Back to the portal")}</Link>}
      </section>
    </main>
  );
}
