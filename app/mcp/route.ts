import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { db } from "@/lib/db";
import { extractText } from "@/lib/extract";
import { type Actor, authorize, refreshProducts } from "@/lib/mcp-api";
import { deleteUpload, saveUpload } from "@/lib/storage";
import { syncCourses } from "@/lib/twenty";

// Remote MCP endpoint for Claude (Claude Code: --transport http, Authorization header).
// Same tools as mcp/server.mjs, but they run against the database directly.
// Every request must send "Authorization: Bearer <MCP_API_TOKEN>".

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

function result(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function buildServer(actor: Actor) {
  const server = new McpServer({ name: "erasight-sales-tools", version: "0.1.0" });

  server.registerTool(
    "list_products",
    { description: "List all products (courses) with document and scenario counts.", inputSchema: {} },
    async () => {
      const courses = await db.course.findMany({
        orderBy: { name: "asc" },
        include: { _count: { select: { documents: true, scenarios: true } } },
      });
      return result({
        courses: courses.map((c) => ({
          id: c.id,
          name: c.name,
          startDate: c.startDate,
          endDate: c.endDate,
          documents: c._count.documents,
          scenarios: c._count.scenarios,
        })),
      });
    },
  );

  server.registerTool(
    "get_product",
    {
      description: "Get one product with its documents and scenarios. Use the ids it returns for the other tools.",
      inputSchema: { course_id: z.string() },
    },
    async ({ course_id }) => {
      const course = await db.course.findUnique({
        where: { id: course_id },
        include: {
          documents: { orderBy: { createdAt: "desc" } },
          scenarios: { orderBy: { createdAt: "asc" } },
        },
      });
      if (!course) throw new Error("Product not found");
      return result({
        id: course.id,
        name: course.name,
        description: course.description,
        startDate: course.startDate,
        endDate: course.endDate,
        documents: course.documents.map((d) => ({
          id: d.id,
          title: d.title,
          fileName: d.fileName,
          searchable: d.extractedText.length > 0,
        })),
        scenarios: course.scenarios.map((s) => ({ id: s.id, title: s.title, body: s.body })),
      });
    },
  );

  server.registerTool(
    "create_scenario",
    {
      description: "Add a sales scenario (talk track) to a product.",
      inputSchema: {
        course_id: z.string(),
        title: z.string().min(1),
        body: z.string().optional(),
      },
    },
    async ({ course_id, title, body }) => {
      const course = await db.course.findUnique({ where: { id: course_id }, select: { id: true } });
      if (!course) throw new Error("Product not found");
      const scenario = await db.scenario.create({
        data: { courseId: course_id, title: title.trim(), body: body ?? "", createdById: actor.id },
      });
      refreshProducts();
      return result({ id: scenario.id, title: scenario.title, body: scenario.body });
    },
  );

  server.registerTool(
    "update_scenario",
    {
      description: "Change the title and/or body of a scenario. Only the fields you send are changed.",
      inputSchema: {
        scenario_id: z.string(),
        title: z.string().min(1).optional(),
        body: z.string().optional(),
      },
    },
    async ({ scenario_id, title, body }) => {
      if (title === undefined && body === undefined) throw new Error("Send title and/or body");
      const existing = await db.scenario.findUnique({ where: { id: scenario_id }, select: { id: true } });
      if (!existing) throw new Error("Scenario not found");
      const scenario = await db.scenario.update({
        where: { id: scenario_id },
        data: {
          ...(title !== undefined && { title: title.trim() }),
          ...(body !== undefined && { body }),
        },
      });
      refreshProducts();
      return result({ id: scenario.id, title: scenario.title, body: scenario.body });
    },
  );

  server.registerTool(
    "delete_scenario",
    {
      description: "Delete a scenario from a product. This cannot be undone.",
      inputSchema: { scenario_id: z.string() },
    },
    async ({ scenario_id }) => {
      const existing = await db.scenario.findUnique({ where: { id: scenario_id }, select: { id: true } });
      if (!existing) throw new Error("Scenario not found");
      await db.scenario.delete({ where: { id: scenario_id } });
      refreshProducts();
      return result({ deleted: scenario_id });
    },
  );

  server.registerTool(
    "upload_document",
    {
      description:
        "Upload a product document. Send the file content as base64. Supported types: PDF, DOCX, PPTX, TXT, MD. Maximum 25 MB. Text is extracted so the document is searchable.",
      inputSchema: {
        course_id: z.string(),
        file_name: z.string().min(1).describe("File name with extension, e.g. outline.pdf"),
        content_base64: z.string().min(1),
        mime_type: z.string().optional(),
        title: z.string().optional().describe("Shown title. Defaults to the file name."),
      },
    },
    async ({ course_id, file_name, content_base64, mime_type, title }) => {
      const course = await db.course.findUnique({ where: { id: course_id }, select: { id: true } });
      if (!course) throw new Error("Product not found");
      const buffer = Buffer.from(content_base64, "base64");
      if (buffer.length === 0) throw new Error("File content is empty");
      if (buffer.length > MAX_UPLOAD_BYTES) throw new Error("File is larger than 25 MB");

      const mimeType = mime_type || "application/octet-stream";
      let filePath: string;
      try {
        filePath = await saveUpload(file_name, buffer, mimeType);
      } catch (error) {
        const message = error instanceof Error ? error.message : "File storage failed";
        throw new Error(`File storage failed: ${message}`);
      }
      const extractedText = await extractText(buffer, file_name, mimeType);
      const doc = await db.document.create({
        data: {
          courseId: course_id,
          title: title?.trim() || file_name,
          fileName: file_name,
          filePath,
          mimeType,
          extractedText,
          uploadedById: actor.id,
        },
      });
      refreshProducts();
      return result({ id: doc.id, title: doc.title, fileName: doc.fileName, searchable: extractedText.length > 0 });
    },
  );

  server.registerTool(
    "delete_document",
    {
      description: "Delete a product document. This cannot be undone.",
      inputSchema: { document_id: z.string() },
    },
    async ({ document_id }) => {
      const doc = await db.document.findUnique({ where: { id: document_id } });
      if (!doc) throw new Error("Document not found");
      await db.document.delete({ where: { id: document_id } });
      await deleteUpload(doc.filePath);
      refreshProducts();
      return result({ deleted: document_id });
    },
  );

  server.registerTool(
    "sync_products",
    { description: "Pull the product list from the Twenty CRM into the Sales Tools app.", inputSchema: {} },
    async () => {
      const count = await syncCourses();
      refreshProducts();
      return result({ synced: count });
    },
  );

  return server;
}

async function handle(request: Request): Promise<Response> {
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  // Stateless: a fresh server and transport for each request.
  const server = buildServer(auth);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
