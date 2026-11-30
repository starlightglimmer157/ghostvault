import * as pdfjsLib from 'pdfjs-dist';
import mammoth from 'mammoth';

// Configure pdfjs worker for Vite bundling
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export const SUPPORTED_FILE_EXTENSIONS = ['.txt', '.md', '.pdf', '.docx', '.png', '.jpg', '.jpeg'];

async function parsePdf(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pages.push(strings.join(' '));
  }

  const text = pages.join('\n\n').trim();
  if (text.length === 0) {
    throw new Error(
      'No selectable text found. This looks like a scanned/image-only PDF—please convert the page to PNG/JPG and upload as an image for local OCR.'
    );
  }
  return text;
}

async function parseDocx(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value.trim();
}

async function parseImage(file: File): Promise<string> {
  // Try Chrome's built-in multimodal Prompt API first if available
  const lm = (window as unknown as {
    LanguageModel?: {
      availability?: (opts?: unknown) => Promise<string>;
      create?: (opts?: unknown) => Promise<{
        prompt: (input: unknown) => Promise<string>;
        destroy?: () => void;
      }>;
    };
  }).LanguageModel;

  if (lm?.create) {
    try {
      const avail = lm.availability
        ? await lm.availability({ expectedInputs: [{ type: 'image' }] })
        : 'available';
      if (avail === 'available' || avail === 'readily') {
        const session = await lm.create({
          expectedInputs: [{ type: 'image' }],
        });
        try {
          const bitmap = await createImageBitmap(file);
          const text = await session.prompt([
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  value:
                    'Extract all visible text from this document image verbatim. Return only the extracted text, no commentary.',
                },
                { type: 'image', value: bitmap },
              ],
            },
          ]);
          if (text?.trim()) {
            return text.trim();
          }
        } finally {
          session.destroy?.();
        }
      }
    } catch {
      // Fall through to tesseract.js
    }
  }

  // Fallback to tesseract.js client-side OCR
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const {
      data: { text },
    } = await worker.recognize(file);
    return text.trim();
  } finally {
    await worker.terminate();
  }
}

/**
 * Extracts plain text from .txt, .md, .pdf, .docx, .png, or .jpg/.jpeg
 * completely client-side in browser memory.
 */
export async function parseLocalFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();

  if (name.endsWith('.txt') || name.endsWith('.md')) {
    return await file.text();
  }
  if (name.endsWith('.pdf')) {
    return await parsePdf(file);
  }
  if (name.endsWith('.docx')) {
    return await parseDocx(file);
  }
  if (name.endsWith('.png') || name.endsWith('.jpg') || name.endsWith('.jpeg')) {
    return await parseImage(file);
  }

  throw new Error(
    `Unsupported file format. Please upload ${SUPPORTED_FILE_EXTENSIONS.join(', ')}.`
  );
}
