import crypto from 'crypto';

export const config = {
  api: { bodyParser: { sizeLimit: '6mb' } },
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
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      return res.status(500).json({ error: 'Vercel Blob Storage is not connected yet.' });
    }

    const body = req.body || {};
    const fileName = body.fileName || body.originalName || body.name || 'report.pdf';
    const rawData = body.dataBase64 || body.fileData || body.base64 || '';

    if (!rawData) {
      return res.status(400).json({ error: 'Missing report file data.' });
    }

    let detectedType = body.contentType || body.mimeType || body.type || '';
    const dataUrlMatch = String(rawData).match(/^data:([^;]+);base64,/);
    if (dataUrlMatch && dataUrlMatch[1]) {
      detectedType = dataUrlMatch[1];
    }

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
      return res.status(400).json({ error: 'File must be under 5MB.' });
    }

    const reportKey = `rep_${crypto.randomBytes(16).toString('hex')}`;
    const blobHost = ['blob', 'vercel-storage', 'com'].join('.');

    const uploadRes = await fetch(`https://${blobHost}/${reportKey}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'x-content-type': detectedType,
        'x-add-random-suffix': '0',
        'x-access': 'private',
      },
      body: buffer,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => '');
      throw new Error(`Failed to store file in cloud storage. ${errText}`);
    }

    return res.status(200).json({
      reportKey,
      originalName: String(fileName).slice(0, 180),
      contentType: detectedType,
      sizeBytes: buffer.length,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Upload failed.' });
  }
}
