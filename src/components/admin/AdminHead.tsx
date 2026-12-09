import type { ReactNode } from "react";
import type { SessionUser } from "@/modules/accounts/session";

export function AdminHead({
  user,
  section,
  title,
  detail,
}: {
  user: SessionUser;
  section: string;
  title: ReactNode;
  detail: string;
}) {
  return (
    <>
      <header className="admin-head" data-section={section} data-user-id={user.id}>
        <div>
          <span className="label">Administração</span>
          <h1>{title}</h1>
          <p className="subtle">{detail}</p>
        </div>
      </header>
    </>
  );
}
