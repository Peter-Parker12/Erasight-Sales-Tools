"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { isValidEmail } from "@/lib/normalize";

const ROLES = ["ADMIN", "AGENT"] as const;
const MIN_PASSWORD = 8;

function usersUrl(text: string, isError = false) {
  return `/admin/users?${isError ? "error" : "message"}=${encodeURIComponent(text)}`;
}

export async function createUser(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const role = String(formData.get("role") ?? "AGENT");

  if (!name) redirect(usersUrl("Name is required", true));
  if (!isValidEmail(email)) redirect(usersUrl("Email looks invalid", true));
  if (password.length < MIN_PASSWORD) redirect(usersUrl(`Password must be at least ${MIN_PASSWORD} characters`, true));
  if (!(ROLES as readonly string[]).includes(role)) redirect(usersUrl("Invalid role", true));

  const exists = await db.user.findUnique({ where: { email } });
  if (exists) redirect(usersUrl(`${email} already has an account`, true));

  await db.user.create({
    data: { name, email, role, passwordHash: await hashPassword(password) },
  });
  revalidatePath("/admin/users");
  redirect(usersUrl(`Added ${name}`));
}

export async function setUserRole(userId: string, formData: FormData) {
  const admin = await requireAdmin();
  const role = String(formData.get("role") ?? "");
  if (!(ROLES as readonly string[]).includes(role)) redirect(usersUrl("Invalid role", true));
  if (userId === admin.id) redirect(usersUrl("You cannot change your own role", true));

  await db.user.update({ where: { id: userId }, data: { role } });
  revalidatePath("/admin/users");
  redirect(usersUrl("Role updated"));
}

export async function setUserActive(userId: string, active: boolean) {
  const admin = await requireAdmin();
  if (userId === admin.id) redirect(usersUrl("You cannot deactivate your own account", true));

  await db.user.update({ where: { id: userId }, data: { active } });
  // Deactivating also signs the user out everywhere.
  if (!active) await db.session.deleteMany({ where: { userId } });
  revalidatePath("/admin/users");
  redirect(usersUrl(active ? "User activated" : "User deactivated"));
}

export async function resetUserPassword(userId: string, formData: FormData) {
  await requireAdmin();
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) redirect(usersUrl(`Password must be at least ${MIN_PASSWORD} characters`, true));

  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
  // Sign the user out so the old session cannot continue.
  await db.session.deleteMany({ where: { userId } });
  revalidatePath("/admin/users");
  redirect(usersUrl("Password reset. The user has been signed out."));
}
