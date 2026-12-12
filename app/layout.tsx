import type { Metadata } from "next";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { logout } from "@/app/login/actions";
import { NavLink } from "@/components/nav-link";
import { AssistantButton } from "@/components/assistant";
import { Suspense } from "react";
import { leadScope } from "@/lib/views";

export const metadata: Metadata = {
  title: "Erasight Sales Tools",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const [leadCount, courseCount] = user
    ? await Promise.all([db.lead.count({ where: leadScope(user) }), db.course.count()])
    : [0, 0];

  return (
    <html lang="en">
      <body className={user ? "shell" : undefined}>
        {user ? (
          <div className="app">
            <aside className="side">
              <div className="brand">Erasight Sales</div>
              <nav className="navs">
                <NavLink href="/">Search</NavLink>
                <NavLink href="/leads" count={leadCount}>Leads</NavLink>
                <NavLink href="/courses" count={courseCount}>Products</NavLink>
                {user.role === "ADMIN" && (
                  <>
                    <NavLink href="/admin/settings">Settings</NavLink>
                    <NavLink href="/admin/users">Users</NavLink>
                    <NavLink href="/admin/logs">Chat log</NavLink>
                  </>
                )}
              </nav>
              <div className="foot">
                <div>
                  {user.name} · {user.role === "ADMIN" ? "Admin" : "Sales agent"}
                </div>
                <form action={logout}>
                  <button className="btn">Sign out</button>
                </form>
              </div>
            </aside>
            <div className="main">{children}</div>
            <Suspense fallback={null}>
              <AssistantButton />
            </Suspense>
          </div>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
