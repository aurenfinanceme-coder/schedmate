import { createWorker } from 'tesseract.js';
import * as pdfjsLib from 'pdfjs-dist';
import type { CorSubjectDraft, OcrWordBox } from '../../types/cor';
import {
  extractCorMetadata,
  groupWordsIntoRows,
  parseCorRowsToSubjects,
  type ParsedCorMetadata,
} from './corParser';

// Configure pdfjs worker via CDN-free Vite URL resolution
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export const ACCEPTED_COR_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
] as const;

export const MAX_COR_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateCorFile(file: File): string | null {
  const isAcceptedType = (ACCEPTED_COR_TYPES as readonly string[]).includes(file.type);
  const hasAcceptedExt = /\.(png|jpe?g|webp|pdf)$/i.test(file.name);

  if (!isAcceptedType && !hasAcceptedExt) {
    return 'Unsupported file format. Please upload a PNG, JPG, WEBP, or PDF COR file.';
  }
  if (file.size === 0) {
    return 'The selected file is empty.';
  }
  if (file.size > MAX_COR_FILE_SIZE_BYTES) {
    return 'File is too large. Maximum allowed size is 15 MB.';
  }
  return null;
}

async function fileToCanvas(file: File): Promise<HTMLCanvasElement> {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 2.0 });

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    await page.render({ canvas, canvasContext: ctx, viewport }).promise;
    return canvas;
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode COR image.'));
      el.src = imageUrl;
    });

    const scale = img.naturalWidth < 1400 ? Math.min(2, 1600 / Math.max(1, img.naturalWidth)) : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

/**
 * Applies grayscale + contrast normalization to improve Tesseract OCR legibility on COR scans.
 */
function preprocessCanvasForOcr(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return source;

  ctx.drawImage(source, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;

  // Contrast stretch + grayscale
  const contrast = 1.35;
  for (let i = 0; i < data.length; i += 4) {
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const adjusted = Math.max(0, Math.min(255, (gray - 128) * contrast + 128));
    data[i] = adjusted;
    data[i + 1] = adjusted;
    data[i + 2] = adjusted;
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

export interface CorOcrExtractionResult {
  rawText: string;
  overallConfidence: number;
  metadata: ParsedCorMetadata;
  subjects: CorSubjectDraft[];
}

export async function runLocalCorOcr(
  file: File,
  onProgress?: (progressPct: number, statusLabel: string) => void
): Promise<CorOcrExtractionResult> {
  onProgress?.(10, 'Preparing COR image...');
  const rawCanvas = await fileToCanvas(file);
  const processedCanvas = preprocessCanvasForOcr(rawCanvas);

  onProgress?.(25, 'Initializing local OCR engine (Tesseract.js)...');
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(30 + Math.round(m.progress * 60), 'Extracting COR text locally...');
      }
    },
  });

  try {
    const result = await worker.recognize(processedCanvas, {}, { blocks: true });
    onProgress?.(92, 'Grouping coordinates and parsing schedule...');

    const wordBoxes: OcrWordBox[] = [];
    const blocks = result.data.blocks ?? [];
    for (const block of blocks) {
      for (const para of block.paragraphs ?? []) {
        for (const line of para.lines ?? []) {
          for (const word of line.words ?? []) {
            if (word.text && word.bbox) {
              wordBoxes.push({
                text: word.text,
                confidence: word.confidence ?? 0,
                bbox: word.bbox,
              });
            }
          }
        }
      }
    }

    const groupedRows =
      wordBoxes.length > 0
        ? groupWordsIntoRows(wordBoxes)
        : result.data.text
            .split(/\r?\n/)
            .map((t) => ({ text: t.trim(), confidence: result.data.confidence ?? 0 }))
            .filter((r) => r.text.length > 0);

    const rowTexts = groupedRows.map((r) => r.text);
    const metadata = extractCorMetadata(rowTexts);
    const subjects = parseCorRowsToSubjects(groupedRows);

    const overallConfidence = Math.round((result.data.confidence ?? 0) * 100) / 100;
    onProgress?.(100, 'Extraction complete. Ready for verification.');

    return {
      rawText: result.data.text,
      overallConfidence,
      metadata,
      subjects,
    };
  } finally {
    await worker.terminate();
  }
}
