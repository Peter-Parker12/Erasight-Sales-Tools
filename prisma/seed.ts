import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../lib/password";

const db = new PrismaClient();

async function main() {
  const accounts = [
    { role: "ADMIN", name: "Admin", email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
    { role: "AGENT", name: "Sales Agent", email: process.env.AGENT_EMAIL, password: process.env.AGENT_PASSWORD },
  ];

  for (const account of accounts) {
    if (!account.email || !account.password) {
      console.log(`Skipping ${account.role}: set ${account.role}_EMAIL and ${account.role}_PASSWORD in .env`);
      continue;
    }
    const email = account.email.trim().toLowerCase();
    const passwordHash = await hashPassword(account.password);
    await db.user.upsert({
      where: { email },
      update: { passwordHash, role: account.role, active: true },
      create: { email, name: account.name, passwordHash, role: account.role },
    });
    console.log(`Upserted ${account.role}: ${email}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
