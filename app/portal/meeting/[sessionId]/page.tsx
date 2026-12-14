import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { serverText } from "../../../../utils/i18n/server";
import { createClient } from "../../../../utils/supabase/server";
import { zoomJoinUrl } from "../../../../utils/zoom/join-url";
import ZoomMeetingRoom from "./ZoomMeetingRoom";
import styles from "./meeting.module.css";

export const dynamic = "force-dynamic";

export default async function MeetingPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId: rawSessionId } = await params;
  const sessionId = Number(rawSessionId);
  if (!Number.isSafeInteger(sessionId) || sessionId < 1) notFound();

  const supabase = await createClient();
  const { text: l, locale } = await serverText();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/portal/meeting/${sessionId}`);

  const [{ data: profile }, { data: session }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name,email,role,tutor_registry_id")
      .eq("id", user.id)
      .single(),
    supabase
      .from("portal_sessions")
      .select(
        "id,session_date,starts_at,duration_minutes,subject,title,zoom_meeting_number,zoom_join_url,zoom_passcode,zoom_status,tutor_registry_id,tutors(name)",
      )
      .eq("id", sessionId)
      .single(),
  ]);

  if (!profile || !session) notFound();

  const tutor = Array.isArray(session.tutors)
    ? session.tutors[0]
    : session.tutors;
  const backHref =
    profile.role === "admin"
      ? "/admin/sessions"
      : profile.role === "tutor"
        ? "/portal/tutor"
        : "/portal";
  const roleLabel =
    profile.role === "admin"
      ? l("관리자 참관", "Admin observer")
      : profile.role === "tutor"
        ? l("튜터 호스트", "Tutor host")
        : profile.role === "parent"
          ? l("보호자", "Parent")
          : l("수강생", "Student");

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <Link href={backHref}>{l("← 일정으로 돌아가기", "← Back to schedule")}</Link>
        <span>
          <b>{l("선배", "Seonbae")}</b>
          <small>ZOOM CLASSROOM</small>
        </span>
        <em>{roleLabel}</em>
      </header>

      <section className={styles.heading}>
        <div>
          <p>LIVE LESSON · SECURE PORTAL ACCESS</p>
          <h1>{session.title}</h1>
          <span>
            {formatDate(session.session_date, locale)} · {session.starts_at.slice(0, 5)}
            {" · "}{l(`${session.duration_minutes}분`, `${session.duration_minutes} min`)}
          </span>
        </div>
        <div className={styles.lessonMeta}>
          <span>{l("과목", "Subject")}</span><b>{session.subject}</b>
          <span>{l("담당 튜터", "Tutor")}</span><b>{tutor?.name || l("선배 튜터", "Seonbae tutor")}</b>
          <span>{l("상태", "Status")}</span><b>{statusLabel(session.zoom_status, l)}</b>
        </div>
      </section>

      <ZoomMeetingRoom
        joinUrl={zoomJoinUrl(session.zoom_join_url, session.zoom_meeting_number)}
        passcode={session.zoom_passcode}
        meetingReady={Boolean(session.zoom_meeting_number)}
        meetingStatus={session.zoom_status}
      />
    </main>
  );
}

function formatDate(value: string, locale: "ko" | "en") {
  return new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function statusLabel(value: string, l: (ko: string, en: string) => string) {
  if (value === "live") return l("진행 중", "In progress");
  if (value === "ended") return l("종료", "Ended");
  if (value === "cancelled") return l("취소", "Cancelled");
  if (value === "scheduled") return l("입장 준비", "Ready to join");
  return l("Zoom 준비 중", "Preparing Zoom");
}
