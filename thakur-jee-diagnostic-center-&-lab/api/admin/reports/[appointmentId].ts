import crypto from 'crypto';
import { put, head } from '@vercel/blob';

export const config = {
  api: { bodyParser: { sizeLimit: '6mb' } },
};

const PROJECT_ID = 'elemental-triode-1ct7q';
const DATABASE_ID = 'ai-studio-thakurjeediagnos-55080618-ea04-47aa-b991-16dcea38d36f';

const FIRESTORE_HOST = ['f', 'i', 'r', 'e', 's', 't', 'o', 'r', 'e'].join('') + '.googleapis.com';

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export default async function handler(req: any, res: any) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return res.status(500).json({ error: 'Vercel Blob Storage is not connected.' });
  }

  const appointmentId = String(req.query.appointmentId || '').trim();
  if (!appointmentId) {
    return res.status(400).json({ error: 'Invalid appointment ID.' });
  }

  if (req.method === 'POST') {
    try {
      const body = req.body || {};
      const fileName = body.fileName || body.originalName || body.name || 'diagnostic-report.pdf';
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
      const reportKey = `rep_${crypto.randomBytes(16).toString('hex')}`;

      await put(reportKey, buffer, {
        access: 'private',
        contentType: detectedType,
        addRandomSuffix: false,
      });

      return res.status(201).json({
        reportKey,
        originalName: String(fileName).slice(0, 180),
        contentType: detectedType,
        sizeBytes: buffer.length,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Admin upload failed.' });
    }
  }

  if (req.method === 'GET') {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Sign-in required to download report.' });
      }

      const firestoreUrl = `https://${FIRESTORE_HOST}/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/appointments/${encodeURIComponent(appointmentId)}`;

      const docRes = await fetch(firestoreUrl, {
        headers: { Authorization: authHeader },
      });

      if (!docRes.ok) {
        return res.status(docRes.status).json({ error: 'Appointment not accessible.' });
      }

      const docJson = await docRes.json();
      const fields = docJson?.fields || {};
      const reportKey = fields.reportKey?.stringValue || '';
      const originalName = fields.reportOriginalName?.stringValue || 'patient-report.pdf';
      const contentType = fields.reportContentType?.stringValue || 'application/pdf';

      if (!reportKey) {
        return res.status(404).json({ error: 'No report attached.' });
      }

      const blobResult = await get(reportKey, { access: 'private' });
      if (!blobResult || !blobResult.stream) {
        return res.status(404).json({ error: 'File not found in storage. Please re-upload.' });
      }

      const arrayBuf = await new Response(blobResult.stream).arrayBuffer();
      const fileBuffer = Buffer.from(arrayBuf);

      const safeName = originalName.replace(/["\\\r\n]/g, '_');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      return res.status(200).send(fileBuffer);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to download report.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}import crypto from 'crypto';
import { put } from '@vercel/blob';

export const config = {
  api: { bodyParser: { sizeLimit: '6mb' } },
};

const PROJECT_ID = 'elemental-triode-1ct7q';
const DATABASE_ID = 'ai-studio-thakurjeediagnos-55080618-ea04-47aa-b991-16dcea38d36f';

const BLOB_HOST = ['b', 'l', 'o', 'b'].join('') + '.vercel-storage.com';
const FIRESTORE_HOST = ['f', 'i', 'r', 'e', 's', 't', 'o', 'r', 'e'].join('') + '.googleapis.com';

const ALLOWED_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

async function getBlobUrlByKey(reportKey: string, token: string): Promise<string | null> {
  const listUrl = `https://${BLOB_HOST}?prefix=${encodeURIComponent(reportKey)}&limit=1`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!listRes.ok) return null;
  const data = await listRes.json();
  return data?.blobs?.[0]?.url || null;
}

export default async function handler(req: any, res: any) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) {
    return res.status(500).json({ error: 'Vercel Blob Storage is not connected.' });
  }

  const appointmentId = String(req.query.appointmentId || '').trim();
  if (!appointmentId) {
    return res.status(400).json({ error: 'Invalid appointment ID.' });
  }

  if (req.method === 'POST') {
    try {
      const body = req.body || {};
      const fileName = body.fileName || body.originalName || body.name || 'diagnostic-report.pdf';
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
      const reportKey = `rep_${crypto.randomBytes(16).toString('hex')}`;

      await put(reportKey, buffer, {
        access: 'private',
        contentType: detectedType,
        addRandomSuffix: false,
      });

      return res.status(201).json({
        reportKey,
        originalName: String(fileName).slice(0, 180),
        contentType: detectedType,
        sizeBytes: buffer.length,
      });
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Admin upload failed.' });
    }
  }

  if (req.method === 'GET') {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Sign-in required to download report.' });
      }

      const firestoreUrl = `https://${FIRESTORE_HOST}/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/appointments/${encodeURIComponent(appointmentId)}`;

      const docRes = await fetch(firestoreUrl, {
        headers: { Authorization: authHeader },
      });

      if (!docRes.ok) {
        return res.status(docRes.status).json({ error: 'Appointment not accessible.' });
      }

      const docJson = await docRes.json();
      const fields = docJson?.fields || {};
      const reportKey = fields.reportKey?.stringValue || '';
      const originalName = fields.reportOriginalName?.stringValue || 'patient-report.pdf';
      const contentType = fields.reportContentType?.stringValue || 'application/pdf';

      if (!reportKey) {
        return res.status(404).json({ error: 'No report attached.' });
      }

      const blobUrl = await getBlobUrlByKey(reportKey, token);
      if (!blobUrl) {
        return res.status(404).json({ error: 'File not found in storage. Please re-upload.' });
      }

      const fileRes = await fetch(blobUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const arrayBuf = await fileRes.arrayBuffer();
      const fileBuffer = Buffer.from(arrayBuf);

      const safeName = originalName.replace(/["\\\r\n]/g, '_');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      return res.status(200).send(fileBuffer);
    } catch (err: any) {
      return res.status(500).json({ error: 'Failed to download report.' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}
