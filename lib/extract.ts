import mammoth from "mammoth";

function clean(text: string) {
  return text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * Extract searchable text. PDF, DOCX, TXT and MD are supported.
 * PPTX is not yet supported; those files are stored and downloadable but not searchable.
 */
export async function extractText(buffer: Buffer, fileName: string, mimeType: string): Promise<string> {
  const lower = fileName.toLowerCase();
  try {
    if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
      const pdf = (await import("pdf-parse")).default;
      const parsed = await pdf(buffer);
      return clean(parsed.text);
    }
    if (lower.endsWith(".docx")) {
      const result = await mammoth.extractRawText({ buffer });
      return clean(result.value);
    }
    if (lower.endsWith(".txt") || lower.endsWith(".md") || mimeType.startsWith("text/")) {
      return clean(buffer.toString("utf8"));
    }
  } catch {
    return "";
  }
  return "";
}
