import type { ReactNode } from "react";
import type { SessionUser } from "@/modules/accounts/session";

export function AdminHead({
  user,
  section,
  title,
  detail,
  children,
}: {
  user: SessionUser;
  section: string;
  title: ReactNode;
  detail: string;
  children?: ReactNode;
}) {
  return (
      <header className="admin-head" data-section={section} data-user-id={user.id}>
        <div>
          <h1>{title}</h1>
          <p className="subtle">{detail}</p>
        </div>
        {children}
      </header>
  );
}
