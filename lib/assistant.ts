import { spawn } from "node:child_process";
import { db } from "./db";

export type Source = { kind: "Document" | "Scenario"; id: string; title: string; excerpt: string };

const MAX_TERMS = 6;
const EXCERPT_CHARS = 1200;

// Words worth searching for: letters and digits, at least 3 characters, no repeats.
function searchTerms(question: string) {
  const words = question
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3);
  return [...new Set(words)].slice(0, MAX_TERMS);
}

// A short piece of text around the first place a search term appears.
function excerptFor(text: string, terms: string[]) {
  const lower = text.toLowerCase();
  const hit = terms.map((t) => lower.indexOf(t)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
  if (hit === undefined) return text.slice(0, EXCERPT_CHARS);
  const start = Math.max(0, hit - 200);
  return (start > 0 ? "…" : "") + text.slice(start, start + EXCERPT_CHARS);
}

// Documents and scenarios that match the question. Limited to one product when one is open.
export async function retrieve(question: string, courseId: string | null): Promise<Source[]> {
  const terms = searchTerms(question);
  if (terms.length === 0) return [];
  const scope = courseId ? { courseId } : {};

  const [documents, scenarios] = await Promise.all([
    db.document.findMany({
      where: {
        ...scope,
        OR: terms.flatMap((t) => [{ title: { contains: t } }, { extractedText: { contains: t } }]),
      },
      select: { id: true, title: true, extractedText: true },
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
    db.scenario.findMany({
      where: {
        ...scope,
        OR: terms.flatMap((t) => [{ title: { contains: t } }, { body: { contains: t } }]),
      },
      select: { id: true, title: true, body: true },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
  ]);

  return [
    ...documents.map((d) => ({
      kind: "Document" as const,
      id: d.id,
      title: d.title,
      excerpt: d.extractedText ? excerptFor(d.extractedText, terms) : "(no text was extracted from this file)",
    })),
    ...scenarios.map((s) => ({
      kind: "Scenario" as const,
      id: s.id,
      title: s.title,
      excerpt: s.body.slice(0, EXCERPT_CHARS),
    })),
  ];
}

// Example conversations for the tone: this product's first, then the rest, up to 8.
export async function pickTone(courseId: string | null) {
  const own = courseId
    ? await db.toneSample.findMany({ where: { courseId }, orderBy: { createdAt: "desc" }, take: 8 })
    : [];
  if (own.length >= 8) return own;
  const others = await db.toneSample.findMany({
    where: courseId ? { NOT: { courseId } } : {},
    orderBy: { createdAt: "desc" },
    take: 8 - own.length,
  });
  return [...own, ...others];
}

export type PromptInput = {
  question: string;
  customer: string | null;
  productName: string | null;
  sources: Source[];
  tone: { title: string; body: string }[];
};

export function buildPrompt({ question, customer, productName, sources, tone }: PromptInput) {
  const facts = sources.length
    ? sources.map((s) => `[${s.kind}: ${s.title}]\n${s.excerpt}`).join("\n\n")
    : "(no matching product information was found)";
  const examples = tone.length
    ? tone.map((t, i) => `--- Example ${i + 1} ---\n${t.body}`).join("\n\n")
    : "(no example conversations uploaded yet; write a clear, friendly reply)";

  return `You are a sales assistant for Erasight, which sells online courses to individual customers in Vietnam.
Write a reply that the sales agent can send to the customer. Write the reply in Vietnamese unless the customer wrote in another language.

Rules:
- Use only facts from PRODUCT INFORMATION. If it does not answer the question, add a short note starting with "Ghi chú cho nhân viên:" saying what is missing. Never invent prices, dates, discounts or policies.
- Match the tone of EXAMPLE CONVERSATIONS: greeting, length, warmth and sign-off. Copy the style, not the content.
- Output only the reply, then a final line "Nguồn:" listing the titles you relied on (or "Nguồn: không có" if none).

PRODUCT: ${productName ?? "not specified"}
CUSTOMER: ${customer ?? "not specified"}

PRODUCT INFORMATION:
${facts}

EXAMPLE CONVERSATIONS:
${examples}

AGENT'S QUESTION OR CUSTOMER'S MESSAGE:
${question}`;
}

// Runs the Claude CLI in print mode, with the subscription token from CLAUDE_CODE_OAUTH_TOKEN.
export function askClaude(prompt: string, timeoutMs = 180_000): Promise<string> {
  const bin = process.env.CLAUDE_BIN || "claude";
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ["-p", "--output-format", "text"], {
      env: process.env,
      stdio: ["pipe", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("The assistant took too long to answer. Try again."));
    }, timeoutMs);

    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (err += chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(new Error(`Cannot start Claude: ${error.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && out.trim()) resolve(out.trim());
      else reject(new Error(err.trim() || `Claude exited with code ${code}`));
    });
    child.stdin.end(prompt);
  });
}
