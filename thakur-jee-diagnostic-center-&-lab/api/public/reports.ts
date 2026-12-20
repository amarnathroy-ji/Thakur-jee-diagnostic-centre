export const config = {
  api: {
    bodyParser: {
      sizeLimit: '6mb',
    },
  },
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { fileName, contentType, dataBase64 } = req.body || {};

    if (!fileName || !dataBase64) {
      return res.status(400).json({ error: 'Missing report file data.' });
    }

    const base64Clean = String(dataBase64).replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(base64Clean, 'base64');
    const safeName = String(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');
    const reportKey = `reports/${Date.now()}_${safeName}`;

    return res.status(200).json({
      reportKey,
      originalName: fileName,
      contentType: contentType || 'application/octet-stream',
      sizeBytes: buffer.length,
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err?.message || 'Failed to process report upload.',
    });
  }
}
