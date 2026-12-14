import RouteSkeleton from "../RouteSkeleton";

export default function Loading() {
  return <RouteSkeleton ko="리포트를 불러오는 중" en="Loading reports" variant="rows" stats rows={4} />;
}
