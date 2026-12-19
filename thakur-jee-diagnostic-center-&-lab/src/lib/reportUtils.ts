export const MAX_REPORT_BYTES = 5 * 1024 * 1024;
export const ALLOWED_REPORT_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedReportType = (typeof ALLOWED_REPORT_TYPES)[number];

const ALLOWED_SET = new Set<string>(ALLOWED_REPORT_TYPES);

/**
 * Infers and normalizes MIME type from both browser-reported `file.type`
 * and filename extension (handles mobile cameras / WhatsApp images where
 * `file.type` may be empty or reported as `image/jpg`).
 */
export function normalizeReportMimeType(fileName: string, rawType?: string): AllowedReportType | '' {
  const lowered = (rawType || '').trim().toLowerCase();
  if (lowered === 'image/jpg' || lowered === 'image/pjpeg') return 'image/jpeg';
  if (lowered === 'image/x-png') return 'image/png';
  if (ALLOWED_SET.has(lowered)) return lowered as AllowedReportType;

  const ext = fileName.trim().toLowerCase().split('.').pop() || '';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'jfif') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return '';
}

export function readBlobAsBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read the selected report file.'));
    reader.readAsDataURL(blob);
  });
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unable to decode image file.'));
    };
    img.src = url;
  });
}

/**
 * Prepares a report/prescription file for upload & Gemini scanning:
 * - Normalizes MIME type (handles empty / `image/jpg` camera files)
 * - Resizes/compresses large JPEG/PNG/WebP photos (> 2 MB or > 2200 px) to keep
 *   handwritten text sharp while staying safely under 5 MB.
 */
export async function prepareReportFile(file: File): Promise<{
  fileName: string;
  contentType: AllowedReportType;
  dataBase64: string;
  sizeBytes: number;
}> {
  const contentType = normalizeReportMimeType(file.name, file.type);
  if (!contentType) {
    throw new Error('Only PDF, JPG, PNG, or WebP files are accepted.');
  }

  if (contentType === 'application/pdf') {
    if (file.size === 0) throw new Error('The selected PDF file is empty.');
    if (file.size > MAX_REPORT_BYTES) {
      throw new Error('Attached PDF report must be 5 MB or smaller.');
    }
    const dataBase64 = await readBlobAsBase64(file);
    return {
      fileName: file.name,
      contentType,
      dataBase64,
      sizeBytes: file.size,
    };
  }

  // Image file: keep as-is when compact, otherwise resize down gracefully via canvas
  if (file.size > 0 && file.size <= 2 * 1024 * 1024) {
    const dataBase64 = await readBlobAsBase64(file);
    return {
      fileName: file.name,
      contentType,
      dataBase64,
      sizeBytes: file.size,
    };
  }

  try {
    const img = await loadImageElement(file);
    const maxDim = 2200;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.84)
    );
    if (!blob || blob.size === 0 || blob.size > MAX_REPORT_BYTES) {
      throw new Error('Compressed image is still larger than 5 MB.');
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'report';
    const dataBase64 = await readBlobAsBase64(blob);
    return {
      fileName: `${baseName}.jpg`,
      contentType: 'image/jpeg',
      dataBase64,
      sizeBytes: blob.size,
    };
  } catch {
    if (file.size === 0) throw new Error('The selected image file is empty.');
    if (file.size > MAX_REPORT_BYTES) {
      throw new Error('Attached image must be 5 MB or smaller. Please upload a smaller photo or PDF.');
    }
    const dataBase64 = await readBlobAsBase64(file);
    return {
      fileName: file.name,
      contentType,
      dataBase64,
      sizeBytes: file.size,
    };
  }
}
