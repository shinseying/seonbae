"use client";

import { useRouter } from "next/navigation";
import { PortalText } from "../PortalLocale";

export default function PendingLogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/login");
        router.refresh();
      }}
    >
      <PortalText ko="로그아웃" en="Log out" />
    </button>
  );
}
