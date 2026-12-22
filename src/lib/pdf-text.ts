import "server-only";
import { extractText, getDocumentProxy } from "unpdf";
import type { Source } from "@/lib/quotes";

/** Text of each page of a PDF. A file that can't be read gives no pages, the same as a scan. */
export async function pdfPages(name: string, base64: string): Promise<Source> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(Buffer.from(base64, "base64")));
    const { text } = await extractText(pdf, { mergePages: false });
    return { name, pages: text };
  } catch (err) {
    console.error(`Reading text from ${name} failed:`, err);
    return { name, pages: [] };
  }
}
