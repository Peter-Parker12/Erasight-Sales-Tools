import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { logout } from "@/app/login/actions";

export const metadata: Metadata = {
  title: "Erasight Sales Tools",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {user && (
          <header className="border-b bg-white">
            <nav className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
              <Link href="/" className="font-semibold">Erasight Sales</Link>
              <Link href="/" className="text-sm text-slate-600 hover:text-slate-900">Search</Link>
              <Link href="/courses" className="text-sm text-slate-600 hover:text-slate-900">Courses</Link>
              <Link href="/leads" className="text-sm text-slate-600 hover:text-slate-900">Leads</Link>
              {user.role === "ADMIN" && (
                <>
                  <Link href="/admin/settings" className="text-sm text-slate-600 hover:text-slate-900">Settings</Link>
                  <Link href="/admin/users" className="text-sm text-slate-600 hover:text-slate-900">Users</Link>
                </>
              )}
              <div className="ml-auto flex items-center gap-3 text-sm">
                <span className="text-slate-500">
                  {user.name} · {user.role === "ADMIN" ? "Admin" : "Sales agent"}
                </span>
                <form action={logout}>
                  <button className="rounded border px-3 py-1 hover:bg-slate-100">Sign out</button>
                </form>
              </div>
            </nav>
          </header>
        )}
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
