"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePortalText } from "../portal/PortalLocale";
import styles from "./my-page.module.css";

export type MyPageProfile = {
  name: string;
  email: string;
  phone: string | null;
  role: "student" | "parent" | "tutor" | "admin";
  createdAt: string;
  privacyVersion: string | null;
  privacyConsentedAt: string | null;
  termsVersion: string | null;
  termsAgreedAt: string | null;
};

export default function MyPageClient({ profile }: { profile: MyPageProfile }) {
  const router = useRouter();
  const { locale, text: l, apiText } = usePortalText();
  const deleteWord = l("회원탈퇴", "DELETE");
  const [darkMode, setDarkMode] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDarkMode(document.documentElement.dataset.theme === "dark");
  }, []);

  function updateTheme(enabled: boolean) {
    const theme = enabled ? "dark" : "light";
    setDarkMode(enabled);
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem("seonbae-theme", theme);
    } catch {
      // The preference still applies for this page when storage is unavailable.
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      });
    } finally {
      router.replace("/");
      router.refresh();
    }
  }

  async function deleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !window.confirm(
        l("계정을 삭제하면 포털 정보와 수업 기록을 더 이상 확인할 수 없습니다. 계속하시겠습니까?", "If you delete your account, you will lose access to your portal and lesson records. Continue?"),
      )
    ) {
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        // The API checks the Korean word whichever language was typed.
        body: JSON.stringify({ password, confirmation: confirmation === deleteWord ? "회원탈퇴" : confirmation }),
      });
      const result = await response.json();

      if (!response.ok) {
        setMessage(apiText(result.error, "계정을 삭제하지 못했습니다.", "Your account could not be deleted. Check your current password and try again."));
        return;
      }

      router.replace(result.destination || "/");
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
        <Link className={styles.brand} href="/">
          <img src="/logo.png" alt="" width="40" height="40" />
          <span>
            <b>Seonbae</b>
            <small>MY PAGE</small>
          </span>
        </Link>
        <nav>
          <Link href={portalDestination(profile.role)}>{profile.role === "admin" ? l("관리자 콘솔", "Admin console") : l("포털", "Portal")}</Link>
          <button type="button" onClick={signOut} disabled={busy}>
            {l("로그아웃", "Log out")}
          </button>
        </nav>
      </header>

      <div className={styles.shell}>
        <aside className={styles.sidebar}>
          <div className={styles.identity}>
            <span className={styles.avatar}>{initials(profile.name)}</span>
            <div>
              <small>{l("로그인 계정", "Signed in as")}</small>
              <strong>{profile.name}</strong>
              <p>{profile.email}</p>
            </div>
          </div>
          <nav aria-label={l("마이페이지 메뉴", "My page menu")}>
            <a href="#info">{l("내 정보", "Profile")}</a>
            <a href="#policies">{l("정책", "Policies")}</a>
            <a href="#settings">{l("설정", "Settings")}</a>
            <button type="button" onClick={signOut} disabled={busy}>
              {l("로그아웃", "Log out")}
            </button>
          </nav>
        </aside>

        <div className={styles.content}>
          <header className={styles.intro}>
            <p>SEONBAE ACCOUNT</p>
            <h1>{l("마이페이지", "My page")}</h1>
            <span>{l("계정 정보와 서비스 설정을 한곳에서 관리하세요.", "Manage your account details and settings in one place.")}</span>
          </header>

          <section className={styles.section} id="info">
            <div className={styles.sectionHeading}>
              <span>01</span>
              <div>
                <p>PROFILE</p>
                <h2>{l("내 정보", "Profile")}</h2>
              </div>
            </div>
            <dl className={styles.infoGrid}>
              <div>
                <dt>{l("이름", "Name")}</dt>
                <dd>{profile.name}</dd>
              </div>
              <div>
                <dt>{l("이메일", "Email")}</dt>
                <dd>{profile.email}</dd>
              </div>
              <div>
                <dt>{l("휴대전화번호", "Mobile number")}</dt>
                <dd>{formatPhone(profile.phone) || l("등록되지 않음", "Not registered")}</dd>
              </div>
              <div>
                <dt>{l("계정 유형", "Account type")}</dt>
                <dd>{roleLabel(profile.role, l)}</dd>
              </div>
              <div>
                <dt>{l("가입일", "Joined")}</dt>
                <dd>{formatDate(profile.createdAt, locale)}</dd>
              </div>
            </dl>
          </section>

          <section className={styles.section} id="policies">
            <div className={styles.sectionHeading}>
              <span>02</span>
              <div>
                <p>POLICIES</p>
                <h2>{l("정책", "Policies")}</h2>
              </div>
            </div>
            <div className={styles.policyGrid}>
              <Link href="/privacy">
                <div>
                  <b>{l("개인정보 처리방침", "Privacy Policy")}</b>
                  <small>
                    {profile.privacyConsentedAt
                      ? l(`${formatDate(profile.privacyConsentedAt, locale)} 동의`, `Agreed ${formatDate(profile.privacyConsentedAt, locale)}`)
                      : l("전문 확인", "Read in full")}
                  </small>
                </div>
                <span>{profile.privacyVersion || l("보기", "View")} ↗</span>
              </Link>
              <Link href="/terms">
                <div>
                  <b>{l("이용약관", "Terms of Service")}</b>
                  <small>
                    {profile.termsAgreedAt
                      ? l(`${formatDate(profile.termsAgreedAt, locale)} 동의`, `Agreed ${formatDate(profile.termsAgreedAt, locale)}`)
                      : l("전문 확인", "Read in full")}
                  </small>
                </div>
                <span>{profile.termsVersion || l("보기", "View")} ↗</span>
              </Link>
            </div>
          </section>

          <section className={styles.section} id="settings">
            <div className={styles.sectionHeading}>
              <span>03</span>
              <div>
                <p>SETTINGS</p>
                <h2>{l("설정", "Settings")}</h2>
              </div>
            </div>
            <div className={styles.settingRow}>
              <div>
                <b>{l("다크 모드", "Dark mode")}</b>
                <p>{l("이 기기에서 선배 화면을 어두운 색상으로 표시합니다.", "Show Seonbae in dark colours on this device.")}</p>
              </div>
              <button
                type="button"
                className={styles.switch}
                role="switch"
                aria-checked={darkMode}
                onClick={() => updateTheme(!darkMode)}
              >
                <span />
                <em>{darkMode ? l("켜짐", "On") : l("꺼짐", "Off")}</em>
              </button>
            </div>

            <div className={styles.danger}>
              <div>
                <p>DANGER ZONE</p>
                <h3>{l("계정 삭제", "Delete account")}</h3>
                {profile.role === "admin" ? (
                  <span>
                    {l("서비스 운영을 보호하기 위해 관리자 계정은 마이페이지에서 삭제할 수 없습니다.", "Admin accounts cannot be deleted here, to protect the service.")}
                  </span>
                ) : (
                  <span>
                    {l("계정과 연결된 프로필·포털 기록이 삭제됩니다. 법령상 보존 의무가 있는 정보와 제한된 기간의 백업은 예외일 수 있습니다.", "This deletes your profile and portal records. Information we must keep by law and short-term backups may be exceptions.")}
                  </span>
                )}
              </div>

              {profile.role !== "admin" && (
                <form onSubmit={deleteAccount}>
                  <label>
                    <span>{l("현재 비밀번호", "Current password")}</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      autoComplete="current-password"
                      required
                    />
                  </label>
                  <label>
                    <span>{l("확인을 위해 ‘회원탈퇴’를 입력하세요", "Type DELETE to confirm")}</span>
                    <input
                      type="text"
                      value={confirmation}
                      onChange={(event) => setConfirmation(event.target.value)}
                      autoComplete="off"
                      required
                    />
                  </label>
                  {message && (
                    <p className={styles.message} role="status">
                      {message}
                    </p>
                  )}
                  <button
                    className={styles.deleteButton}
                    type="submit"
                    disabled={busy || !password || confirmation !== deleteWord}
                  >
                    {busy ? l("처리 중...", "Working...") : l("계정 영구 삭제", "Delete account permanently")}
                  </button>
                </form>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

function initials(value: string) {
  const clean = value.trim();
  if (!clean) return "선";
  if (/^[가-힣]/.test(clean)) return clean.slice(-2);
  return clean
    .split(/\s+/)
    .map((word) => word[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function portalDestination(role: MyPageProfile["role"]) {
  if (role === "admin") return "/admin";
  if (role === "tutor") return "/portal/tutor";
  return "/portal";
}

function roleLabel(role: MyPageProfile["role"], l: (ko: string, en: string) => string) {
  if (role === "admin") return l("관리자", "Admin");
  if (role === "tutor") return l("튜터", "Tutor");
  if (role === "parent") return l("보호자", "Parent");
  return l("학생", "Student");
}

function formatDate(value: string | null, locale: "ko" | "en") {
  if (!value) return locale === "ko" ? "기록 없음" : "No record";
  return new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(value));
}

function formatPhone(value: string | null) {
  if (!value) return "";
  if (value.startsWith("+8210") && value.length === 13) {
    return `0${value.slice(3)}`;
  }
  return value.replace(/-/g, "");
}
