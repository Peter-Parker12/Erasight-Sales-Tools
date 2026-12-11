import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { createUser, resetUserPassword, setUserActive, setUserRole } from "./actions";

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const admin = await requireAdmin();
  const { message, error } = await searchParams;
  const users = await db.user.findMany({ orderBy: [{ active: "desc" }, { createdAt: "asc" }] });

  return (
    <section className="page space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Users</h1>
        <p className="text-sm text-slate-500">Admins manage products, documents and scenarios. Agents work their own leads.</p>
      </div>

      {message && <p className="rounded bg-green-50 p-2 text-sm text-green-800">{message}</p>}
      {error && <p className="rounded bg-red-50 p-2 text-sm text-red-700">{error}</p>}

      <form action={createUser} className="grid gap-3 rounded-lg border bg-white p-4 md:grid-cols-[1fr_1fr_1fr_auto_auto]">
        <input name="name" required placeholder="Full name" className="rounded border px-3 py-2 text-sm" />
        <input name="email" type="email" required placeholder="Email" className="rounded border px-3 py-2 text-sm" />
        <input name="password" type="password" required minLength={8} placeholder="Temporary password (8+)" className="rounded border px-3 py-2 text-sm" />
        <select name="role" defaultValue="AGENT" className="rounded border bg-white px-3 py-2 text-sm">
          <option value="AGENT">Sales agent</option>
          <option value="ADMIN">Admin</option>
        </select>
        <button className="rounded bg-slate-900 px-4 py-2 text-sm text-white hover:bg-slate-700">Add user</button>
      </form>

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-left">
            <tr>
              <th className="px-4 py-2">Name</th>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2">Role</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Reset password</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const isSelf = u.id === admin.id;
              return (
                <tr key={u.id} className="border-t align-top">
                  <td className="px-4 py-3 font-medium">
                    {u.name}
                    {isSelf && <span className="ml-2 text-xs text-slate-400">(you)</span>}
                  </td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">
                    <form action={setUserRole.bind(null, u.id)} className="flex items-center gap-2">
                      <select name="role" defaultValue={u.role} disabled={isSelf} className="rounded border bg-white px-2 py-1">
                        <option value="AGENT">Sales agent</option>
                        <option value="ADMIN">Admin</option>
                      </select>
                      {!isSelf && <button className="text-xs text-slate-600 hover:underline">Save</button>}
                    </form>
                  </td>
                  <td className="px-4 py-3">
                    {isSelf ? (
                      <span className="text-slate-400">Active</span>
                    ) : (
                      <form action={setUserActive.bind(null, u.id, !u.active)}>
                        <button className={u.active ? "text-red-600 hover:underline" : "text-green-700 hover:underline"}>
                          {u.active ? "Active · Deactivate" : "Inactive · Activate"}
                        </button>
                      </form>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <form action={resetUserPassword.bind(null, u.id)} className="flex items-center gap-2">
                      <input name="password" type="password" minLength={8} required placeholder="New password" className="w-40 rounded border px-2 py-1" />
                      <button className="rounded border px-2 py-1 text-xs hover:bg-slate-100">Reset</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
