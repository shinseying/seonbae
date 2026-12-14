import RouteSkeleton from "../RouteSkeleton";

export default function Loading() {
  return <RouteSkeleton ko="숙제를 불러오는 중" en="Loading homework" variant="rows" stats rows={5} />;
}
