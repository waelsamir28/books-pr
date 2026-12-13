import { readStoredPdf } from "@/lib/pdf-store";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const stored = await readStoredPdf(id);
  if (!stored) {
    return new Response("ملف PDF غير موجود في المخزن.", { status: 404 });
  }
  const url = new URL(request.url);
  const download = url.searchParams.get("download") === "1";
  const filename = encodeURIComponent(stored.record.originalName || "document.pdf");

  return new Response(new Uint8Array(stored.bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(stored.bytes.byteLength),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${filename}`,
      "Cache-Control": "private, max-age=3600",
    },
  });
}
