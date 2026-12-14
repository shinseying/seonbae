import RouteSkeleton from "../RouteSkeleton";

export default function Loading() {
  return <RouteSkeleton ko="튜터 목록을 불러오는 중" en="Loading tutors" variant="cards" rows={6} />;
}
