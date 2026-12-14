import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import firebaseConfig from './firebase-applet-config.json';

dotenv.config();

const MAX_REPORT_BYTES = 5 * 1024 * 1024;
const ALLOWED_REPORT_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const SAFE_APPOINTMENT_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_REPORT_KEY_REGEX = /^rep_[a-f0-9]{32}$/;

const REPORTS_DIR = path.resolve(process.cwd(), 'uploads', 'reports');

function ensureReportsDir() {
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  ensureReportsDir();
  app.use(express.json({ limit: '8mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Upload validated patient previous report/prescription file (stored off-Firestore to avoid 1 MiB doc blobs)
  app.post('/api/public/reports', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const contentType = String(body.contentType ?? '').trim().toLowerCase();
    const rawName = String(body.fileName ?? 'patient-report').trim();
    const dataBase64 = String(body.dataBase64 ?? '').trim();

    if (!ALLOWED_REPORT_TYPES.has(contentType)) {
      res.status(400).json({ error: 'Only PDF, JPG, PNG, or WebP report files are accepted.' });
      return;
    }
    if (!dataBase64) {
      res.status(400).json({ error: 'Attached report file appears empty.' });
      return;
    }

    const buffer = Buffer.from(dataBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_REPORT_BYTES) {
      res.status(400).json({ error: 'Attached report must be 5 MB or smaller.' });
      return;
    }

    const cleanName =
      path
        .basename(rawName)
        .replace(/[^a-zA-Z0-9._ -]/g, '_')
        .slice(0, 180) || 'patient-report';

    const reportKey = `rep_${crypto.randomBytes(16).toString('hex')}`;
    const destPath = path.resolve(REPORTS_DIR, reportKey);
    if (!destPath.startsWith(REPORTS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid report destination.' });
      return;
    }

    try {
      ensureReportsDir();
      fs.writeFileSync(destPath, buffer);
      res.status(201).json({
        reportKey,
        originalName: cleanName,
        contentType,
        sizeBytes: buffer.length,
      });
    } catch {
      res.status(500).json({ error: 'Could not save the attached report file.' });
    }
  });

  // Admin-only report download: verifies Firebase ID token & RBAC by reading the appointment via Firestore REST API
  // using the caller's own Bearer token (enforced strictly by firestore.rules with zero Admin SDK IAM requirements).
  app.get('/api/admin/reports/:appointmentId', async (req: Request, res: Response) => {
    const appointmentId = String(req.params.appointmentId ?? '').trim();
    if (!SAFE_APPOINTMENT_ID_REGEX.test(appointmentId)) {
      res.status(400).json({ error: 'Invalid appointment ID.' });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Administrator sign-in is required.' });
      return;
    }

    const firestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfig.firestoreDatabaseId
    )}/documents/appointments/${encodeURIComponent(appointmentId)}`;

    try {
      const firestoreRes = await fetch(firestoreUrl, {
        headers: { Authorization: authHeader },
      });

      if (firestoreRes.status === 401 || firestoreRes.status === 403) {
        res.status(403).json({ error: 'Access denied. Authorized diagnostic center staff only.' });
        return;
      }
      if (firestoreRes.status === 404) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }
      if (!firestoreRes.ok) {
        res.status(502).json({ error: 'Unable to verify appointment authorization.' });
        return;
      }

      const docJson = (await firestoreRes.json()) as {
        fields?: Record<string, { stringValue?: string; booleanValue?: boolean }>;
      };
      const fields = docJson.fields ?? {};
      const reportKey = fields.reportKey?.stringValue ?? '';
      const originalName = fields.reportOriginalName?.stringValue ?? 'patient-report';
      const contentType = fields.reportContentType?.stringValue ?? 'application/octet-stream';

      if (!SAFE_REPORT_KEY_REGEX.test(reportKey) || !ALLOWED_REPORT_TYPES.has(contentType)) {
        res.status(404).json({ error: 'No report attached to this appointment.' });
        return;
      }

      const filePath = path.resolve(REPORTS_DIR, reportKey);
      if (!filePath.startsWith(REPORTS_DIR + path.sep) || !fs.existsSync(filePath)) {
        res.status(404).json({ error: 'Attached report file is no longer available on disk.' });
        return;
      }

      const safeName = originalName.replace(/["\\\r\n]/g, '_');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.sendFile(filePath);
    } catch {
      res.status(500).json({ error: 'Unable to download attached report.' });
    }
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`THAKUR JEE Diagnostic Center server listening on http://localhost:${PORT}`);
  });
}

startServer();
