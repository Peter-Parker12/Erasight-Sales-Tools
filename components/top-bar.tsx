import type { ReactNode } from "react";

export function TopBar({
  title,
  search,
  children,
}: {
  title: string;
  search?: { action: string; q: string; placeholder: string };
  children?: ReactNode;
}) {
  return (
    <header className="top">
      <h1>{title}</h1>
      {search && (
        <form action={search.action} method="GET" className="searchform">
          <input className="gsearch" name="q" defaultValue={search.q} placeholder={search.placeholder} />
        </form>
      )}
      {children && <div className="top-actions">{children}</div>}
    </header>
  );
}
