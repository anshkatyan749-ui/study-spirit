export interface ExtractedMaterial {
  text: string;
  sourceLabel: string;
  note?: string;
  imageBase64?: string;
  imageMimeType?: string;
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "youtu.be") {
      const id = parsed.pathname.slice(1).split("/")[0];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com") {
      if (parsed.pathname === "/watch") {
        const v = parsed.searchParams.get("v");
        return v && /^[A-Za-z0-9_-]{6,20}$/.test(v) ? v : null;
      }
      const shortsOrEmbed = /^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{6,20})/.exec(parsed.pathname);
      if (shortsOrEmbed) return shortsOrEmbed[1];
    }
  } catch {
    return null;
  }
  return null;
}

export async function fetchYouTubeMetadata(url: string): Promise<{
  videoId: string;
  title: string;
  author: string;
  thumbnailUrl: string;
}> {
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) {
    throw new Error("Enter a valid YouTube video URL (youtube.com/watch?v=... or youtu.be/...).");
  }
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  try {
    const res = await fetch(
      `https://noembed.com/embed?url=${encodeURIComponent(canonicalUrl)}`
    );
    if (res.ok) {
      const data = (await res.json()) as { title?: string; author_name?: string };
      if (data.title) {
        return {
          videoId,
          title: data.title,
          author: data.author_name || "YouTube Creator",
          thumbnailUrl,
        };
      }
    }
  } catch {
    // Fallback if offline or blocked
  }

  return {
    videoId,
    title: `YouTube Video (${videoId})`,
    author: "YouTube",
    thumbnailUrl,
  };
}

export async function extractTextFromFile(
  file: File,
  onProgress?: (pct: number, status: string) => void
): Promise<ExtractedMaterial> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (file.type.startsWith("text/") || ["txt", "md", "csv", "srt", "vtt"].includes(ext)) {
    onProgress?.(50, "Reading text file...");
    const text = await file.text();
    const cleaned = text
      .replace(/^\d+\s*$/gm, "")
      .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}/g, "");
    onProgress?.(100, "Text ready");
    return { text: cleaned.trim(), sourceLabel: file.name };
  }

  if (file.type === "application/pdf" || ext === "pdf") {
    onProgress?.(15, "Loading PDF parser...");
    const pdfjs = await import("pdfjs-dist");
    const workerUrl = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

    onProgress?.(35, "Extracting PDF pages...");
    const buffer = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data: buffer }).promise;
    const pageTexts: string[] = [];
    const maxPages = Math.min(doc.numPages, 25);
    for (let p = 1; p <= maxPages; p += 1) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean);
      pageTexts.push(strings.join(" "));
      onProgress?.(35 + Math.round((p / maxPages) * 65), `Reading page ${p} of ${maxPages}...`);
    }
    const combined = pageTexts.join("\n").trim();
    return {
      text: combined,
      sourceLabel: `${file.name} (${doc.numPages} pages)`,
      note:
        combined.length < 40
          ? "This PDF appears scanned (little selectable text). Paste key notes or add an image screenshot for OCR."
          : undefined,
    };
  }

  if (file.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp"].includes(ext)) {
    onProgress?.(15, "Starting in-browser OCR...");
    const base64Promise = new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = String(reader.result || "");
        const idx = res.indexOf(",");
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error("Could not read image"));
      reader.readAsDataURL(file);
    });

    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker("eng", 1, {
      logger: (m) => {
        if (m.status === "recognizing text" && typeof m.progress === "number") {
          onProgress?.(20 + Math.round(m.progress * 75), "Reading text from image...");
        }
      },
    });
    const {
      data: { text },
    } = await worker.recognize(file);
    await worker.terminate();
    const imageBase64 = await base64Promise;
    onProgress?.(100, "Image processed");
    return {
      text: text.trim(),
      sourceLabel: file.name,
      imageBase64,
      imageMimeType: file.type || "image/png",
      note:
        text.trim().length < 30
          ? "OCR found limited printed text (handwriting or diagrams). Add a few bullet notes below or use your own Gemini key for vision analysis."
          : undefined,
    };
  }

  if (file.type.startsWith("video/") || ["mp4", "webm", "mov", "mkv"].includes(ext)) {
    onProgress?.(40, "Inspecting local video file...");
    const duration = await new Promise<number>((resolve) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      const url = URL.createObjectURL(file);
      video.onloadedmetadata = () => {
        const d = Number.isFinite(video.duration) ? video.duration : 0;
        URL.revokeObjectURL(url);
        resolve(d);
      };
      video.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      video.src = url;
    });
    onProgress?.(100, "Video loaded");
    const mins = duration > 0 ? Math.round(duration / 60) : 0;
    const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
    return {
      text: "",
      sourceLabel: `${file.name}${mins > 0 ? ` (${mins} min)` : ""}`,
      note: `Loaded local video "${cleanTitle}". Browsers do not transcribe spoken audio offline—upload its .srt/.vtt captions or paste key points below to generate questions from the video.`,
    };
  }

  throw new Error("Unsupported file type. Upload a PDF, Image (PNG/JPG), Text/Markdown/SRT, or local Video.");
}
