import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import { createWorker } from 'tesseract.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export async function extractTextFromStudyFile(
  file: File,
  onProgress?: (label: string) => void
): Promise<string> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) {
    onProgress?.('Reading text file...');
    return await file.text();
  }

  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    onProgress?.('Extracting PDF pages locally...');
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s{2,}/g, ' ')
        .trim();
      if (pageText) {
        pages.push(`Section ${i}\n${pageText}`);
      }
    }
    return pages.join('\n\n');
  }

  if (name.endsWith('.docx')) {
    onProgress?.('Extracting DOCX paragraphs locally...');
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    const xmlFile = zip.file('word/document.xml');
    if (!xmlFile) throw new Error('Invalid DOCX: word/document.xml not found.');
    const xmlText = await xmlFile.async('string');
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const paragraphs = Array.from(doc.getElementsByTagName('w:p'));
    return paragraphs
      .map((p) =>
        Array.from(p.getElementsByTagName('w:t'))
          .map((t) => t.textContent ?? '')
          .join('')
          .trim()
      )
      .filter(Boolean)
      .join('\n');
  }

  if (name.endsWith('.pptx')) {
    onProgress?.('Extracting PPTX slides locally...');
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
      .sort((a, b) => {
        const numA = Number(a.match(/\d+/)?.[0] ?? 0);
        const numB = Number(b.match(/\d+/)?.[0] ?? 0);
        return numA - numB;
      });

    if (slideFiles.length === 0) throw new Error('No slides found in PPTX.');
    const slidesOut: string[] = [];
    for (const sf of slideFiles) {
      const slideNum = sf.match(/\d+/)?.[0] ?? '?';
      const xmlText = await zip.file(sf)!.async('string');
      const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
      const texts = Array.from(doc.getElementsByTagName('a:t'))
        .map((t) => t.textContent?.trim() ?? '')
        .filter(Boolean);
      if (texts.length > 0) {
        slidesOut.push(`Slide ${slideNum}\n${texts.join('\n')}`);
      }
    }
    return slidesOut.join('\n\n');
  }

  if (/\.(png|jpe?g|webp)$/i.test(name) || file.type.startsWith('image/')) {
    onProgress?.('Running local OCR on image...');
    const worker = await createWorker('eng');
    try {
      const res = await worker.recognize(file);
      return res.data.text;
    } finally {
      await worker.terminate();
    }
  }

  throw new Error('Unsupported file type. Supported formats: PDF, DOCX, PPTX, PNG, JPG, WEBP, TXT, MD.');
}
