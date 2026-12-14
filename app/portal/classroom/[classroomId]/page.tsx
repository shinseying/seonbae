import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { serverText } from "../../../../utils/i18n/server";
import { createAdminClient } from "../../../../utils/supabase/admin";
import { createClient } from "../../../../utils/supabase/server";
import { zoomJoinUrl } from "../../../../utils/zoom/join-url";
import ClassroomCalendar from "./ClassroomCalendar";
import ClassroomTools from "./ClassroomTools";
import { EndMatchRequest, JoinRequests } from "./RoomRequests";
import styles from "../classroom.module.css";

export const dynamic = "force-dynamic";

// One classroom, opened from the list. Everything the room holds lives here:
// the lessons and their Zoom links, the homework and its feedback, and the
// recordings once a lesson has ended.
export default async function ClassroomDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ classroomId: string }>;
  searchParams: Promise<{ cancel?: string }>;
}) {
  const { classroomId: raw } = await params;
  const { cancel } = await searchParams;
  const classroomId = Number(raw);
  if (!Number.isSafeInteger(classroomId) || classroomId < 1) notFound();

  const supabase = await createClient();
  const { text: l, locale } = await serverText();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/portal/classroom/${classroomId}`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,account_status,tutor_registry_id")
    .eq("id", user.id)
    .single();
  if (profile?.account_status !== "approved") redirect("/portal/pending");

  const admin = createAdminClient();
  const { data: room } = await admin
    .from("classrooms")
    .select("id,title,join_code,join_password,student_id,tutor_registry_id,ended_at,purge_after")
    .eq("id", classroomId)
    .maybeSingle();
  if (!room) notFound();

  // Membership decides access; the room is not readable by id alone.
  const isTutor = profile.role === "tutor" && profile.tutor_registry_id === room.tutor_registry_id;
  const isStudent = room.student_id === user.id;
  let isMember = false;
  if (!isTutor && !isStudent) {
    const { data: membership } = await admin
      .from("classroom_members")
      .select("id")
      .eq("classroom_id", room.id)
      .eq("user_id", user.id)
      .eq("status", "approved")
      .maybeSingle();
    isMember = Boolean(membership);
  }
  if (!isTutor && !isStudent && !isMember) notFound();
  // An ended match is an archive for the student and parents only.
  const ended = Boolean(room.ended_at);
  if (ended && !isStudent && !isMember) notFound();

  // Opening the room is what clears its dot on the 내 교실 list.
  await admin
    .from("classroom_reads")
    .upsert({ classroom_id: room.id, user_id: user.id, last_seen_at: new Date().toISOString() });

  const [{ data: tutor }, { data: student }, { data: memberRows }, { data: endRequest }] = await Promise.all([
    admin.from("tutors").select("name").eq("registry_id", room.tutor_registry_id).maybeSingle(),
    room.student_id
      ? admin.from("profiles").select("full_name,email").eq("id", room.student_id).maybeSingle()
      : Promise.resolve({ data: null }),
    admin
      .from("classroom_members")
      .select("id,user_id,role,status,requested_at")
      .eq("classroom_id", room.id)
      .in("status", ["approved", "pending"]),
    admin
      .from("classroom_end_requests")
      .select("id")
      .eq("classroom_id", room.id)
      .eq("status", "pending")
      .maybeSingle(),
  ]);

  // Who else is in the room, so opening it shows the parents too.
  const memberIds = (memberRows ?? []).map((row) => row.user_id);
  const { data: memberProfiles } = memberIds.length
    ? await admin.from("profiles").select("id,full_name,email").in("id", memberIds)
    : { data: [] as Array<{ id: string; full_name: string | null; email: string }> };
  const memberName = (userId: string) => {
    const person = (memberProfiles ?? []).find((item) => item.id === userId);
    return person?.full_name || person?.email || l("회원", "Member");
  };
  const members = (memberRows ?? [])
    .filter((row) => row.status === "approved")
    .map((row) => ({ id: row.user_id, name: memberName(row.user_id), role: row.role }));
  // A tutor decides who joins, and only while the match is running.
  const joinRequests = isTutor && !ended
    ? (memberRows ?? [])
        .filter((row) => row.status === "pending")
        .map((row) => ({ id: row.id, name: memberName(row.user_id), role: row.role }))
    : [];

  const [{ data: lessons }, { data: homework }] = await Promise.all([
    room.student_id
      ? admin
          .from("portal_sessions")
          .select("id,session_date,starts_at,duration_minutes,subject,title,notes,zoom_status,zoom_meeting_number,zoom_join_url,recording_url,cancellation_reason")
          .eq("user_id", room.student_id)
          .eq("tutor_registry_id", room.tutor_registry_id)
          .lte("created_at", room.ended_at ?? "infinity")
          .order("session_date", { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
    room.student_id
      ? admin
          .from("portal_assignments")
          .select("id,title,due_date,status,feedback,instructions,student_attachment_name,submitted_at")
          .eq("student_id", room.student_id)
          .eq("tutor_registry_id", room.tutor_registry_id)
          .lte("created_at", room.ended_at ?? "infinity")
          .order("due_date", { ascending: false })
      : Promise.resolve({ data: [] as any[] }),
  ]);

  const title = room.title || `${student?.full_name || l("빈 자리", "Open seat")} · ${tutor?.name || room.tutor_registry_id}`;

  return (
    <main className={styles.page}>
      <section className={styles.shell}>
        <header className={styles.heading}>
          <Link className={styles.backLink} href="/portal/classroom">{l("← 내 교실", "← My classrooms")}</Link>
          <p>CLASSROOM</p>
          <h1>{title}</h1>
          <span>
            {l("학생", "Student")} {student?.full_name || l("배정 전", "Not matched yet")} · {l("튜터", "Tutor")} {tutor?.name || room.tutor_registry_id}
          </span>
        </header>

        {ended && (
          <div className={styles.archiveBox}>
            <p>
              {l(
                `${archiveDay(room.ended_at, locale)}에 매칭이 종료된 교실입니다. 수업, 숙제와 피드백은 ${archiveDay(room.purge_after, locale)}까지 보관되며 그 뒤 삭제됩니다.`,
                `This match ended on ${archiveDay(room.ended_at, locale)}. Lessons, homework, and feedback are kept until ${archiveDay(room.purge_after, locale)} and then deleted.`,
              )}
            </p>
            <a href={`/api/classroom/archive?classroomId=${room.id}`} download>{l("기록 전체 내려받기 (ZIP)", "Download all records (ZIP)")}</a>
          </div>
        )}

        {joinRequests.length > 0 && <JoinRequests requests={joinRequests} />}

        {!ended && (isTutor || isStudent) && (
          <div className={styles.codeBox}>
            <div><small>{l("교실 ID", "Classroom ID")}</small><b>{room.join_code}</b></div>
            <div><small>{l("비밀번호", "Password")}</small><b>{room.join_password}</b></div>
            <p>{l("보호자에게 전달하면 이 교실에 참여를 요청할 수 있습니다.", "Share these with a parent so they can ask to join this classroom.")}</p>
          </div>
        )}

        {isTutor && !ended && (
          <ClassroomTools
            studentId={room.student_id}
            assignments={(homework ?? []).map((item) => ({
              id: item.id,
              title: item.title,
              instructions: item.instructions,
              dueDate: item.due_date,
              status: item.status,
              feedback: item.feedback,
              studentAttachmentName: item.student_attachment_name,
              submittedAt: item.submitted_at,
            }))}
          />
        )}

        <ClassroomCalendar
          lessons={(lessons ?? []).map((lesson) => ({
            id: lesson.id,
            date: lesson.session_date,
            startsAt: lesson.starts_at,
            title: lesson.title,
            subject: lesson.subject,
            status: lesson.zoom_status,
            cancellationReason: lesson.cancellation_reason,
          }))}
          readOnly={ended}
          initialLessonId={Number(cancel) || null}
        />

        <section className={styles.block}>
          <h3>{l("Zoom 수업", "Zoom lessons")}</h3>
          {(lessons ?? []).length ? (lessons ?? []).map((lesson) => {
            const joinUrl = zoomJoinUrl(lesson.zoom_join_url, lesson.zoom_meeting_number);
            const joinable = !ended && joinUrl && lesson.zoom_status !== "cancelled" && lesson.zoom_status !== "ended";
            return (
              <article key={lesson.id} className={styles.item}>
                <div>
                  <b>{lesson.title}</b>
                  <small>
                    {lesson.session_date} {lesson.starts_at?.slice(0, 5)} · {lesson.subject}
                    {lesson.duration_minutes ? l(` · ${lesson.duration_minutes}분`, ` · ${lesson.duration_minutes} min`) : ""}
                  </small>
                </div>
                {joinable
                  ? <a href={joinUrl ?? undefined} target="_blank" rel="noreferrer">{l("Zoom 입장", "Join Zoom")} ↗</a>
                  : lesson.recording_url
                    ? <a href={lesson.recording_url} target="_blank" rel="noreferrer">{l("녹화본 보기", "Watch recording")} ↗</a>
                    : <span data-status={lesson.zoom_status}>{lesson.zoom_status === "ended" ? l("녹화 준비 중", "Recording on the way") : lesson.zoom_status === "cancelled" ? l("취소됨", "Cancelled") : l("예정", "Scheduled")}</span>}
                {lesson.notes && <p className={styles.feedback}>{lesson.notes}</p>}
              </article>
            );
          }) : <p className={styles.blockEmpty}>{l("등록된 수업이 없습니다.", "No lessons yet.")}</p>}
        </section>

        <section className={styles.block}>
          <h3>{l("숙제와 피드백", "Homework and feedback")}</h3>
          {(homework ?? []).length ? (homework ?? []).map((item) => (
            <article key={item.id} className={styles.item}>
              <div>
                <b>{item.title}</b>
                <small>{item.due_date ? l(`마감 ${item.due_date}`, `Due ${item.due_date}`) : l("마감 없음", "No due date")}</small>
              </div>
              <span data-status={item.status}>
                {item.status === "graded" ? l("반환 완료", "Returned") : item.status === "submitted" ? l("제출 완료", "Turned in") : item.status === "needs_revision" ? l("수정 필요", "Needs revision") : l("진행 중", "Assigned")}
              </span>
              {item.instructions && <p className={styles.feedback}>{item.instructions}</p>}
              {item.feedback && <p className={styles.feedback}>{item.feedback}</p>}
            </article>
          )) : <p className={styles.blockEmpty}>{l("등록된 숙제가 없습니다.", "No homework yet.")}</p>}
        </section>

        <section className={styles.block}>
          <h3>{l("참여 중인 보호자", "Parents in this classroom")}</h3>
          {members.filter((member) => member.role === "parent").length ? (
            <p className={styles.blockEmpty}>
              {members.filter((member) => member.role === "parent").map((member) => member.name).join(", ")}
            </p>
          ) : (
            <p className={styles.blockEmpty}>{l("아직 참여 중인 보호자가 없습니다.", "No parents have joined yet.")}</p>
          )}
        </section>

        {!ended && room.student_id && (
          <EndMatchRequest classroomId={room.id} title={title} pending={Boolean(endRequest)} />
        )}
      </section>
    </main>
  );
}

function archiveDay(value: string | null, locale: "ko" | "en") {
  if (!value) return "";
  return new Intl.DateTimeFormat(locale === "ko" ? "ko-KR" : "en-US", { timeZone: "Asia/Seoul", month: "long", day: "numeric" }).format(new Date(value));
}
