import crypto from 'crypto';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '6mb',
    },
  },
};

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = req.body || {};
    const fileName = body.fileName || body.originalName || body.name || 'report.pdf';
    const rawData = body.dataBase64 || body.fileData || body.base64 || '';

    if (!rawData) {
      return res.status(400).json({ error: 'Missing report file data.' });
    }

    // Extract MIME type from data URL or request fields
    let detectedType = body.contentType || body.mimeType || body.type || '';
    const dataUrlMatch = String(rawData).match(/^data:([^;]+);base64,/);
    if (dataUrlMatch && dataUrlMatch[1]) {
      detectedType = dataUrlMatch[1];
    }

    // Fallback based on file extension if needed
    if (!ALLOWED_TYPES.has(detectedType)) {
      const lower = String(fileName).toLowerCase();
      if (lower.endsWith('.png')) detectedType = 'image/png';
      else if (lower.endsWith('.webp')) detectedType = 'image/webp';
      else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) detectedType = 'image/jpeg';
      else detectedType = 'application/pdf';
    }

    const base64Clean = String(rawData).replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64Clean, 'base64');

    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'Invalid file size (must be under 5MB).' });
    }

    // Matches REPORT_KEY_REGEX: /^rep_[a-f0-9]{32}$/
    const reportKey = `rep_${crypto.randomBytes(16).toString('hex')}`;

    return res.status(200).json({
      reportKey,
      originalName: String(fileName).slice(0, 180),
      contentType: detectedType,
      sizeBytes: buffer.length,
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Failed to process report upload.',
    });
  }
}
