import { db } from "./db";

type Viewer = { id: string; role: string };

// Admins see every lead. Agents see only the leads they own.
export function leadScope(user: Viewer) {
  return user.role === "ADMIN" ? {} : { ownerId: user.id };
}

// One product with the documents, scenarios and leads the viewer may see.
export function loadProduct(courseId: string, user: Viewer) {
  return db.course.findUnique({
    where: { id: courseId },
    include: {
      documents: {
        orderBy: { createdAt: "desc" },
        select: { id: true, title: true, fileName: true, extractedText: true },
      },
      scenarios: {
        orderBy: { createdAt: "asc" },
        select: { id: true, title: true, body: true },
      },
      leads: {
        where: leadScope(user),
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, phone: true, leadType: true },
      },
    },
  });
}
