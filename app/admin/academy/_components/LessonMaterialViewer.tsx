"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, FileDown, FileText, Maximize2, X } from "lucide-react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { usePortalI18n } from "@/app/admin/_components/PortalI18n";
import { fileHref } from "@/lib/files/href";

const PILL_CLASS =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 sm:px-4";
const PILL_OUTLINE_CLASS = `${PILL_CLASS} border border-black/10 text-brand-dark hover:bg-black/5 dark:border-white/15 dark:text-white dark:hover:bg-white/10`;

// Widest a page is drawn: beyond this, lines of text get hard to follow.
const MAX_PAGE_WIDTH = 1100;

function isPdf(fileName: string | null): boolean {
  return (fileName ?? "").toLowerCase().endsWith(".pdf");
}

function isPptx(fileName: string | null): boolean {
  return /\.pptx?$/i.test(fileName ?? "");
}

// Fetches the file client-side and downloads it via an object URL instead
// of a plain <a download> link, so it keeps its own name and a refused or
// missing file can't navigate the learner away from the lesson.
async function downloadFile(url: string, fileName: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}).`);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(objectUrl);
}

// Renders one page at a time onto a canvas via pdfjs, instead of dumping the
// whole document into an <iframe>, so learners can page through it like a
// slide deck. The worker is bundled locally (rather than pulled from a CDN)
// so it loads from our own origin and needs no CSP changes. The "legacy"
// build is the one with polyfills: learners' phones aren't always recent.
function PdfPager({ url, label }: { url: string; label: string }) {
  const { t } = usePortalI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [numPages, setNumPages] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // Bumped after the window changes size, to redraw the page to fit.
  const [resizes, setResizes] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: PDFDocumentLoadingTask | null = null;

    (async () => {
      const pdfjsLib = await import("pdfjs-dist/legacy/build/pdf.mjs");
      if (cancelled) return;
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
        import.meta.url,
      ).toString();

      try {
        loadingTask = pdfjsLib.getDocument({ url });
        const doc = await loadingTask.promise;
        if (cancelled) return;
        docRef.current = doc;
        setNumPages(doc.numPages);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      docRef.current = null;
      void loadingTask?.destroy();
    };
  }, [url]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setResizes((n) => n + 1), 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  // Full screen: Escape closes, arrow keys turn pages, the page behind stays put.
  useEffect(() => {
    if (!expanded || !numPages) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
      if (e.key === "ArrowLeft") setPage((p) => Math.max(1, p - 1));
      if (e.key === "ArrowRight") setPage((p) => Math.min(numPages, p + 1));
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [expanded, numPages]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [page]);

  useEffect(() => {
    const doc = docRef.current;
    const canvas = canvasRef.current;
    const box = scrollRef.current;
    if (!doc || !canvas || !box || !numPages) return;

    let cancelled = false;
    let renderTask: RenderTask | null = null;
    (async () => {
      const pdfPage = await doc.getPage(page);
      if (cancelled) return;

      const base = pdfPage.getViewport({ scale: 1 });
      const style = getComputedStyle(box);
      const roomX = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const roomY = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      let width = Math.min(roomX, MAX_PAGE_WIDTH);
      // A slide in full screen should be visible whole; a document page is
      // fitted to the width and scrolled instead, or its text would be tiny.
      if (expanded && base.width > base.height) width = Math.min(roomX, roomY * (base.width / base.height));

      // Drawn at the screen's real pixel density so text is sharp, capped so
      // a high-density phone doesn't run out of canvas memory.
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = pdfPage.getViewport({ scale: (width / base.width) * density });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.style.width = `${Math.floor(width)}px`;
      try {
        renderTask = pdfPage.render({ canvas, viewport });
        await renderTask.promise;
      } catch {
        // Render tasks throw when cancelled mid-flight (e.g. rapid page
        // flips) — nothing to surface to the user in that case.
      }
    })();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [page, numPages, expanded, resizes]);

  if (failed) {
    return (
      <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
        {t.material.pdfFailed}
      </p>
    );
  }

  const viewer = (
    <div
      {...(expanded ? { role: "dialog", "aria-modal": true, "aria-label": label } : {})}
      className={
        expanded
          ? "fixed inset-0 z-[100] flex flex-col bg-white dark:bg-brand-dark"
          : "mt-3 overflow-hidden rounded-2xl border border-black/10 dark:border-white/15"
      }
    >
      <div
        ref={scrollRef}
        className={`overflow-auto bg-black/5 p-2 [scrollbar-gutter:stable] dark:bg-white/5 sm:p-4 ${
          expanded ? "min-h-0 flex-1" : "max-h-[70vh] min-h-48 lg:max-h-[80vh]"
        }`}
      >
        <canvas ref={canvasRef} aria-label={label} className="mx-auto block max-w-full rounded-lg shadow-sm" />
      </div>

      {numPages !== null && (
        <div className="border-t border-black/5 bg-white dark:border-white/10 dark:bg-brand-dark-2">
          {numPages > 1 && (
            <div className="h-1 bg-black/5 dark:bg-white/10" aria-hidden="true">
              <div
                className="h-full rounded-r-full bg-brand-blue transition-[width] duration-300"
                style={{ width: `${(page / numPages) * 100}%` }}
              />
            </div>
          )}
          <div className="flex items-center gap-2 p-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:p-3">
            {numPages > 1 && (
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className={PILL_OUTLINE_CLASS}
                aria-label={t.material.previousPage}
              >
                <ChevronLeft size={18} />
                <span className="hidden sm:inline">{t.material.previousPage}</span>
              </button>
            )}
            <span
              aria-live="polite"
              className="flex-1 text-center text-sm font-medium tabular-nums text-brand-gray dark:text-white/60"
            >
              {t.material.pageOf(page, numPages)}
            </span>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              className={PILL_OUTLINE_CLASS}
              aria-label={expanded ? t.material.exitFullScreen : t.material.fullScreen}
              title={expanded ? t.material.exitFullScreen : t.material.fullScreen}
            >
              {expanded ? <X size={18} /> : <Maximize2 size={16} />}
            </button>
            {numPages > 1 && (
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(numPages, p + 1))}
                disabled={page >= numPages}
                className={`${PILL_CLASS} bg-brand-blue text-white hover:bg-brand-blue/90`}
                aria-label={t.material.nextPage}
              >
                <span className="hidden sm:inline">{t.material.nextPage}</span>
                <ChevronRight size={18} />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  // Portalled to <body> so no ancestor's overflow or transform can clip it.
  return expanded ? createPortal(viewer, document.body) : viewer;
}

// No client-side PPTX renderer exists, so slides are paged through via
// Office Online's embed viewer instead — it fetches the file itself and has
// its own built-in slide navigation. It can't log in, so for a private file
// it's given a link that stops working after a few minutes.
function PptxViewer({ url, label }: { url: string; label: string }) {
  const { t } = usePortalI18n();
  const isPrivate = url.startsWith("/");
  const [openUrl, setOpenUrl] = useState(isPrivate ? null : url);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isPrivate) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${url}?link=1`);
        if (!res.ok) throw new Error();
        const link: { url: string } = await res.json();
        if (!cancelled) setOpenUrl(link.url);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, isPrivate]);

  if (failed) {
    return <p className="mt-1 text-xs text-brand-gray dark:text-white/60">{t.material.pdfFailed}</p>;
  }
  if (!openUrl) {
    return <div className="mt-3 h-96 w-full animate-pulse rounded-2xl bg-black/5 dark:bg-white/5 lg:h-[70vh]" />;
  }

  const embedSrc = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(openUrl)}`;
  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-black/10 dark:border-white/15">
      <iframe src={embedSrc} title={label} allowFullScreen className="h-96 w-full lg:h-[70vh]" />
    </div>
  );
}

export default function LessonMaterialViewer({
  materialUrl,
  materialFileName,
}: {
  materialUrl: string;
  materialFileName: string | null;
}) {
  const { t } = usePortalI18n();
  const [open, setOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const pdf = isPdf(materialFileName);
  const pptx = isPptx(materialFileName);
  const previewable = pdf || pptx;
  const label = materialFileName ?? t.material.fallbackLabel;
  const href = fileHref(materialUrl);

  async function handleDownload() {
    setDownloading(true);
    try {
      await downloadFile(href, label);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-brand-blue">
        {previewable && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1 hover:underline"
          >
            <FileText size={12} /> {open ? t.material.hide : t.material.view} {label}
          </button>
        )}
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-1 hover:underline disabled:opacity-60"
        >
          <FileDown size={12} /> {downloading ? t.material.downloading : t.material.download}
        </button>
      </div>

      {open && pdf && <PdfPager key={href} url={href} label={label} />}
      {open && pptx && <PptxViewer key={href} url={href} label={label} />}
      {!previewable && (
        <p className="mt-1 text-xs text-brand-gray dark:text-white/60">
          Preview isn&apos;t available for this file type — download to view.
        </p>
      )}
    </div>
  );
}
