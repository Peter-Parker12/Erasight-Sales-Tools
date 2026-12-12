#!/usr/bin/env node
// MCP server for the Sales Tools app on the VPS. It talks to the app's /api/mcp routes
// over HTTPS, so it works from any machine that has the URL and token.
//
// Required environment:
//   SALES_TOOLS_URL    e.g. https://sales.erasight.net
//   SALES_TOOLS_TOKEN  the same value as MCP_API_TOKEN on the server

import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE_URL = (process.env.SALES_TOOLS_URL ?? "").replace(/\/+$/, "");
const TOKEN = process.env.SALES_TOOLS_TOKEN ?? "";

if (!BASE_URL || !TOKEN) {
  console.error("Set SALES_TOOLS_URL and SALES_TOOLS_TOKEN before starting the Sales Tools MCP server.");
  process.exit(1);
}

const MIME_BY_EXT = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ".txt": "text/plain",
  ".md": "text/markdown",
};

async function api(method, path, body) {
  const headers = { Authorization: `Bearer ${TOKEN}` };
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(`${BASE_URL}/api/mcp${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    throw new Error(`Cannot reach ${BASE_URL}: ${error.message}`);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed with HTTP ${res.status}`);
  return data;
}

// Wraps a tool so that errors come back to the model as readable tool errors.
function tool(fn) {
  return async (args) => {
    try {
      const data = await fn(args);
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    } catch (error) {
      return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
    }
  };
}

const id = (value) => encodeURIComponent(value);

const server = new McpServer({ name: "erasight-sales-tools", version: "0.1.0" });

server.registerTool(
  "list_products",
  {
    description: "List all products (courses) with their document and scenario counts.",
    inputSchema: {},
  },
  tool(() => api("GET", "/courses")),
);

server.registerTool(
  "get_product",
  {
    description: "Get one product with its documents and scenarios. Use the ids it returns for the other tools.",
    inputSchema: { course_id: z.string().describe("Product id from list_products") },
  },
  tool(({ course_id }) => api("GET", `/courses/${id(course_id)}`)),
);

server.registerTool(
  "create_scenario",
  {
    description: "Add a sales scenario (talk track) to a product.",
    inputSchema: {
      course_id: z.string().describe("Product id"),
      title: z.string().min(1).describe("Short scenario title, e.g. 'Price objection'"),
      body: z.string().optional().describe("Steps and talk track"),
    },
  },
  tool(({ course_id, title, body }) =>
    api("POST", `/courses/${id(course_id)}/scenarios`, { title, body: body ?? "" }),
  ),
);

server.registerTool(
  "update_scenario",
  {
    description: "Change the title and/or body of a scenario. Only the fields you send are changed.",
    inputSchema: {
      scenario_id: z.string().describe("Scenario id from get_product"),
      title: z.string().min(1).optional(),
      body: z.string().optional(),
    },
  },
  tool(({ scenario_id, title, body }) => {
    const changes = {};
    if (title !== undefined) changes.title = title;
    if (body !== undefined) changes.body = body;
    return api("PATCH", `/scenarios/${id(scenario_id)}`, changes);
  }),
);

server.registerTool(
  "delete_scenario",
  {
    description: "Delete a scenario from a product. This cannot be undone.",
    inputSchema: { scenario_id: z.string() },
  },
  tool(({ scenario_id }) => api("DELETE", `/scenarios/${id(scenario_id)}`)),
);

server.registerTool(
  "upload_document",
  {
    description:
      "Upload a local file as a product document. Supported types: PDF, DOCX, PPTX, TXT, MD. Maximum 25 MB. Text is extracted so the document is searchable.",
    inputSchema: {
      course_id: z.string().describe("Product id"),
      file_path: z.string().describe("Absolute path to the file on this machine"),
      title: z.string().optional().describe("Shown title. Defaults to the file name."),
    },
  },
  tool(async ({ course_id, file_path, title }) => {
    const buffer = await readFile(file_path);
    const ext = extname(file_path).toLowerCase();
    return api("POST", `/courses/${id(course_id)}/documents`, {
      fileName: basename(file_path),
      contentBase64: buffer.toString("base64"),
      mimeType: MIME_BY_EXT[ext] ?? "application/octet-stream",
      title,
    });
  }),
);

server.registerTool(
  "delete_document",
  {
    description: "Delete a product document. This cannot be undone.",
    inputSchema: { document_id: z.string().describe("Document id from get_product") },
  },
  tool(({ document_id }) => api("DELETE", `/documents/${id(document_id)}`)),
);

server.registerTool(
  "sync_products",
  {
    description: "Pull the product list from the Twenty CRM into the Sales Tools app.",
    inputSchema: {},
  },
  tool(() => api("POST", "/sync")),
);

await server.connect(new StdioServerTransport());
