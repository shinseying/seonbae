import RouteSkeleton from "../RouteSkeleton";

export default function Loading() {
  return <RouteSkeleton ko="결제 내역을 불러오는 중" en="Loading billing" variant="rows" stats rows={5} />;
}
