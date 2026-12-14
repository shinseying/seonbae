"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { usePortalText } from "../../portal/PortalLocale";
import styles from "../verification.module.css";

const CLOSE_SECONDS = 15;

export default function ThankYouClient({ email, reviewPending = false }: { email: string; reviewPending?: boolean }) {
  const router = useRouter();
  const { text: l } = usePortalText();
  const [seconds, setSeconds] = useState(CLOSE_SECONDS);

  useEffect(() => {
    const interval = window.setInterval(() => setSeconds((current) => Math.max(0, current - 1)), 1000);
    const timeout = window.setTimeout(() => router.replace("/?verified=1"), CLOSE_SECONDS * 1000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [router]);

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Link className={styles.brand} href="/"><img src="/logo.png" alt="" width="40" height="40" /> Seonbae</Link>
        <section className={styles.card}>
          <p className={styles.eyebrow}>EMAIL VERIFIED</p>
          <h1>{l("확인되었습니다.", "You are verified.")}<br />{l("반갑습니다.", "Welcome.")}</h1>
          <p className={styles.description}>{l(`${email} 인증이 완료되었고 로그인 상태가 유지됩니다.`, `${email} is verified and you are signed in.`)} {reviewPending ? l("가입 심사는 관리자 포털에서 이어집니다.", "Our team will now review your application.") : l("이제 포털을 바로 이용하실 수 있습니다.", "You can use the portal right away.")}</p>
          <div className={styles.actions}>
            <button className={styles.primary} type="button" onClick={() => router.replace("/?verified=1")}>{l("지금 홈으로 이동", "Go to the home page")}</button>
          </div>
          <p className={styles.timer}><strong>{l(`${seconds}초`, `${seconds}s`)}</strong> {l("뒤 이 화면이 닫히고 홈으로 이동합니다.", "until this page closes and takes you home.")}</p>
        </section>
      </div>
    </main>
  );
}
