import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8')
) as {
  apiKey: string;
  projectId: string;
  firestoreDatabaseId: string;
};

dotenv.config();

const BOOTSTRAPPED_OWNER_EMAIL = 'amarnathkumarbgp1818@gmail.com';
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

function normalizeReportMimeType(fileName: string, rawType?: string): string {
  const lowered = (rawType || '').trim().toLowerCase();
  if (lowered === 'image/jpg' || lowered === 'image/pjpeg') return 'image/jpeg';
  if (lowered === 'image/x-png') return 'image/png';
  if (ALLOWED_REPORT_TYPES.has(lowered)) return lowered;

  const ext = fileName.trim().toLowerCase().split('.').pop() || '';
  if (ext === 'pdf') return 'application/pdf';
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'jfif') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  return '';
}

function adminDocId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function extractJsonObjectText(interaction: {
  output_text?: string;
  steps?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): string {
  let raw = (interaction.output_text ?? '').trim();
  if (!raw && Array.isArray(interaction.steps)) {
    raw = interaction.steps
      .filter((s) => s.type === 'model_output' && Array.isArray(s.content))
      .flatMap((s) => s.content ?? [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text ?? '')
      .join('')
      .trim();
  }
  const stripped = stripJsonCodeFences(raw);
  if (stripped.startsWith('{') && stripped.endsWith('}')) {
    return stripped;
  }
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return stripped.slice(firstBrace, lastBrace + 1);
  }
  return stripped || '{}';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function verifySignedInUserToken(authHeader: string | undefined): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
} | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!lookupRes.ok) return null;
    const data = (await lookupRes.json().catch(() => ({}))) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.localId || !u?.email) return null;
    return {
      uid: u.localId,
      email: u.email.toLowerCase(),
      emailVerified: Boolean(u.emailVerified),
    };
  } catch {
    return null;
  }
}

function ensureReportsDir() {
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  ensureReportsDir();
  app.use(express.json({ limit: '10mb' }));

  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object') {
      const errType = (err as { type?: string }).type;
      const errStatus = (err as { status?: number; statusCode?: number }).status ?? (err as { statusCode?: number }).statusCode;
      if (errType === 'entity.too.large' || errStatus === 413) {
        res.status(413).json({
          error: 'Uploaded file is too large. Please upload a PDF or image that is 5 MB or smaller.',
        });
        return;
      }
      if (errType === 'entity.parse.failed' || err instanceof SyntaxError) {
        res.status(400).json({
          error: 'The upload request could not be read. Please try uploading the file again.',
        });
        return;
      }
    }
    if (req.path.startsWith('/api/')) {
      console.error('[API middleware error]:', err);
      res.status(500).json({
        error: 'Server encountered an unexpected error processing this request. Please try again.',
      });
      return;
    }
    next(err);
  });

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Server-side reverse geocoding proxy (avoids browser CORS blocks on Google Maps REST APIs)
  app.get('/api/maps/reverse-geocode', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    const apiKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();

    if (!apiKey) {
      res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
      return;
    }

    type ParsedAddress = {
      formattedAddress: string;
      street: string;
      landmark: string;
      city: string;
      pincode: string;
      plusCode: string;
    };

    const extractFromComponents = (
      components: Array<{ longText?: string; long_name?: string; types?: string[] }>,
      formattedAddress: string,
      plusCode: string
    ): ParsedAddress => {
      const findByTypes = (wanted: string[]): string => {
        for (const t of wanted) {
          const match = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
          const text = match?.longText || match?.long_name || '';
          if (text) return text;
        }
        return '';
      };

      const premise = findByTypes(['premise', 'subpremise']);
      const streetNumber = findByTypes(['street_number']);
      const route = findByTypes(['route']);
      const sublocality2 = findByTypes(['sublocality_level_2', 'sublocality_level_3']);
      const sublocality1 = findByTypes(['sublocality_level_1', 'sublocality', 'neighborhood']);
      const city = findByTypes([
        'locality',
        'administrative_area_level_3',
        'administrative_area_level_2',
      ]);
      const pincodeRaw = findByTypes(['postal_code']);
      const pincode = /^[1-9][0-9]{5}$/.test(pincodeRaw) ? pincodeRaw : '';
      const landmark = findByTypes(['point_of_interest', 'establishment', 'landmark']);

      const streetParts = [premise, streetNumber, route, sublocality2, sublocality1].filter(
        (v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx
      );
      let street = streetParts.join(', ');
      if (!street && formattedAddress) {
        street = formattedAddress
          .split(',')
          .slice(0, 2)
          .map((s) => s.trim())
          .filter(Boolean)
          .join(', ');
      }

      return {
        formattedAddress,
        street: street.slice(0, 180),
        landmark: landmark.slice(0, 80),
        city: city.slice(0, 60),
        pincode,
        plusCode,
      };
    };

    try {
      // Modern Geocoding API v4 reverse geocode
      const v4Url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      v4Url.searchParams.set('location.latitude', String(lat));
      v4Url.searchParams.set('location.longitude', String(lng));
      v4Url.searchParams.set('languageCode', 'en');
      v4Url.searchParams.set('regionCode', 'IN');

      const v4Res = await fetch(v4Url.toString(), {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'results.placeId,results.formattedAddress,results.addressComponents,plusCode',
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
      });

      if (v4Res.status === 429) {
        res.status(429).json({
          error: 'Google Maps reverse geocoding quota reached.',
          quotaExceeded: true,
        });
        return;
      }

      if (v4Res.ok) {
        const v4Data = (await v4Res.json()) as {
          results?: Array<{
            formattedAddress?: string;
            addressComponents?: Array<{ longText?: string; types?: string[] }>;
          }>;
          plusCode?: { compoundCode?: string; globalCode?: string };
        };
        const top = v4Data.results?.[0];
        if (top?.formattedAddress) {
          const parsed = extractFromComponents(
            top.addressComponents ?? [],
            top.formattedAddress,
            v4Data.plusCode?.compoundCode || v4Data.plusCode?.globalCode || ''
          );
          res.json(parsed);
          return;
        }
      }

      // Fallback to standard Geocoding REST API (maps.googleapis.com/maps/api/geocode/json)
      const legacyRestUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      legacyRestUrl.searchParams.set('latlng', `${lat},${lng}`);
      legacyRestUrl.searchParams.set('language', 'en');
      legacyRestUrl.searchParams.set('region', 'in');
      legacyRestUrl.searchParams.set('key', apiKey);

      const restRes = await fetch(legacyRestUrl.toString(), {
        headers: {
          'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
        },
      });

      if (restRes.status === 429) {
        res.status(429).json({
          error: 'Google Maps reverse geocoding quota reached.',
          quotaExceeded: true,
        });
        return;
      }

      const restData = (await restRes.json().catch(() => ({}))) as {
        status?: string;
        results?: Array<{
          formatted_address?: string;
          address_components?: Array<{ long_name?: string; types?: string[] }>;
        }>;
        plus_code?: { compound_code?: string; global_code?: string };
      };

      if (restData.status === 'OVER_QUERY_LIMIT' || restData.status === 'OVER_DAILY_LIMIT') {
        res.status(429).json({
          error: 'Google Maps reverse geocoding quota reached.',
          quotaExceeded: true,
        });
        return;
      }

      const first = restData.results?.[0];
      if (!first?.formatted_address) {
        res.json({
          formattedAddress: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
          street: '',
          landmark: '',
          city: '',
          pincode: '',
          plusCode: restData.plus_code?.compound_code || '',
        });
        return;
      }

      const parsed = extractFromComponents(
        first.address_components ?? [],
        first.formatted_address,
        restData.plus_code?.compound_code || restData.plus_code?.global_code || ''
      );
      res.json(parsed);
    } catch {
      res.status(502).json({ error: 'Unable to look up address for these coordinates right now.' });
    }
  });

  // Server-side AI Report & Prescription Analyzer (Gemini Interactions API — auto-selects matching test categories)
  app.post('/api/ai/analyze-report', async (req: Request, res: Response) => {
    const signedInUser = await verifySignedInUserToken(req.headers.authorization);
    if (!signedInUser || !signedInUser.emailVerified) {
      res.status(401).json({ error: 'Please sign in with a verified account to use AI report scanning.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'AI analysis service is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body ?? {};
    const fileName = String(body.fileName ?? 'prescription').trim();
    const contentType = normalizeReportMimeType(fileName, String(body.contentType ?? ''));
    const dataBase64 = String(body.dataBase64 ?? '').replace(/^data:[^;]+;base64,/i, '').trim();
    const rawCategories = Array.isArray(body.categories) ? body.categories : [];

    if (!contentType || !ALLOWED_REPORT_TYPES.has(contentType)) {
      res.status(400).json({ error: 'Only PDF, JPG, PNG, or WebP report files can be analyzed.' });
      return;
    }
    if (!dataBase64) {
      res.status(400).json({ error: 'Uploaded report file is empty.' });
      return;
    }

    const buffer = Buffer.from(dataBase64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_REPORT_BYTES) {
      res.status(400).json({ error: 'Report file must be 5 MB or smaller for AI scanning.' });
      return;
    }

    type CatalogCandidate = {
      id: string;
      name: string;
      department: string;
      description: string;
    };

    const cleanCategories: CatalogCandidate[] = (rawCategories as unknown[])
      .slice(0, 50)
      .map((c: unknown): CatalogCandidate => {
        const obj = (c && typeof c === 'object' ? c : {}) as Record<string, unknown>;
        return {
          id: String(obj.id ?? '').trim().slice(0, 128),
          name: String(obj.name ?? '').trim().slice(0, 120),
          department: String(obj.department ?? '').trim().slice(0, 80),
          description: String(obj.description ?? '').trim().slice(0, 300),
        };
      })
      .filter((c) => SAFE_APPOINTMENT_ID_REGEX.test(c.id) && c.name.length >= 2);

    if (cleanCategories.length === 0) {
      res.status(400).json({ error: 'No active diagnostic test categories were provided for matching.' });
      return;
    }

    const validCategoryIds = new Set(cleanCategories.map((c) => c.id));
    const catalogListing = cleanCategories
      .map(
        (c) =>
          `- ID: "${c.id}" | Category: "${c.name}" | Department: "${c.department}" | Covers: ${c.description}`
      )
      .join('\n');

    const promptText = [
      'Carefully read this uploaded medical lab report, doctor prescription (printed OR handwritten, even slightly rotated/dim), or test requisition.',
      'Look especially under sections labeled Rx, Adv, Advise, Inv, Ix, Lab Tests, Investigations, Pathology, Radiology, or circled/ticked items.',
      'Common Indian prescription abbreviations to recognize:',
      '- Hematology/CBC: CBC, CBP, Hemogram, Hb, Hemoglobin, TLC, DLC, WBC, RBC, PCV, PLT, Platelet, ESR, Blood Group, Peripheral Smear',
      '- Biochemistry/LFT/KFT/Lipid: LFT, Bilirubin, SGOT, AST, SGPT, ALT, ALP, Protein, Albumin, KFT, RFT, Urea, BUN, Creatinine, S. Cr, Uric Acid, Electrolytes, Na/K/Cl, Calcium, Lipid Profile, Cholesterol, Triglycerides, HDL, LDL',
      '- Thyroid/Hormones/Vitamins: TFT, TSH, T3, T4, FT3, FT4, Free T3/T4, Prolactin, LH, FSH, Testosterone, Estradiol, Vit D, 25-OH Vitamin D, Vit B12, Ferritin, Iron',
      '- Diabetes: FBS, PPBS, RBS, Blood Sugar, Sugar F/PP, Glucose, HbA1c, GTT',
      '- Microbiology/Serology/Fever: Widal, Typhidot, Dengue, NS1, IgM, IgG, Malaria, MP, Urine R/M, Urine Routine, CUE, Urine C/S, Urine Culture, Stool R/M, CRP, RA Factor, ASO, Fever Panel, HBsAg, HCV, HIV, VDRL',
      '- Cardiac/ECG: ECG, 12-Lead ECG, Troponin, Trop-I, CK-MB, hs-CRP',
      '- Ultrasound/Imaging: USG, Ultrasound, Whole Abdomen, W/A, KUB, Pelvis, TVS, ANC, Obstetric, Thyroid USG',
      '- Full Body / Preventive: Full Body Checkup, Master Health Checkup, Health Package, Routine Screening',
      '',
      'Map EVERY identified test to ALL matching THAKUR JEE Diagnostic Center catalog IDs below.',
      'Rules:',
      '1. Only return category IDs that exist verbatim in the catalog list below.',
      '2. Return MULTIPLE category IDs whenever the document spans multiple test categories (for example CBC + LFT + Thyroid + HbA1c).',
      '3. List every specific individual test name found in the document in detectedTests (e.g., "CBC", "TSH", "HbA1c", "LFT", "S. Creatinine", "USG Whole Abdomen"). Do NOT include medicines/tablets (Tab, Cap, Syp, Inj) as diagnostic tests.',
      '4. Never invent prices, fees, or medical diagnoses. Keep summary concise (1–2 sentences).',
      '5. If patient name is clearly visible on the report/prescription, include it in extractedPatientName; otherwise return an empty string.',
      '6. If fasting or sample preparation notes are mentioned (e.g., "Fasting 10-12 hrs", "PP 2 hrs after meal", "Empty stomach"), summarize them briefly in clinicalNotes; otherwise return an empty string.',
      '',
      'AVAILABLE TEST CATEGORIES CATALOG:',
      catalogListing,
    ].join('\n');

    const mediaBlock =
      contentType === 'application/pdf'
        ? {
            type: 'document' as const,
            mime_type: 'application/pdf',
            data: dataBase64,
          }
        : {
            type: 'image' as const,
            mime_type: contentType,
            data: dataBase64,
          };

    try {
      const callModel = () =>
        ai.interactions.create({
          model: 'gemini-helium',
          input: [
            mediaBlock,
            {
              type: 'text',
              text: promptText,
            },
          ],
          system_instruction:
            'You are a clinical diagnostic intake assistant for THAKUR JEE Diagnostic Center & Lab in India. Extract ordered or reported laboratory and imaging tests from printed or handwritten prescriptions and map them strictly to the provided catalog IDs. Ignore prescribed medications (Tab, Cap, Syp, Inj, Oint). Never give medical advice, diagnoses, or pricing.',
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                matchedCategoryIds: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'All matching category IDs from the provided catalog.',
                },
                detectedTests: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'Specific individual lab or imaging test names seen in the document.',
                },
                extractedPatientName: {
                  type: 'string',
                  description: 'Patient name if clearly printed or written on the document, else empty string.',
                },
                clinicalNotes: {
                  type: 'string',
                  description: 'Short fasting or doctor preparation note if mentioned, else empty string.',
                },
                summary: {
                  type: 'string',
                  description: 'Concise 1-2 sentence summary of the tests identified in the uploaded document.',
                },
              },
              required: [
                'matchedCategoryIds',
                'detectedTests',
                'extractedPatientName',
                'clinicalNotes',
                'summary',
              ],
            },
          },
          store: false,
        });

      let interaction;
      try {
        interaction = await callModel();
      } catch (firstErr: unknown) {
        const firstMsg = firstErr instanceof Error ? firstErr.message : String(firstErr ?? '');
        if (/500|502|503|504|DEADLINE_EXCEEDED|UNAVAILABLE|timeout|ECONNRESET|fetch failed/i.test(firstMsg)) {
          await new Promise((r) => setTimeout(r, 900));
          interaction = await callModel();
        } else {
          throw firstErr;
        }
      }

      const rawJson = extractJsonObjectText(
        interaction as {
          output_text?: string;
          steps?: Array<{
            type?: string;
            content?: Array<{ type?: string; text?: string }>;
          }>;
        }
      );
      const parsed = JSON.parse(rawJson || '{}') as {
        matchedCategoryIds?: unknown;
        detectedTests?: unknown;
        extractedPatientName?: unknown;
        clinicalNotes?: unknown;
        summary?: unknown;
      };

      const matchedCategoryIds = Array.from(
        new Set(
          (Array.isArray(parsed.matchedCategoryIds) ? parsed.matchedCategoryIds : [])
            .map((id) => String(id ?? '').trim())
            .filter((id) => validCategoryIds.has(id))
        )
      ).slice(0, 10);

      const detectedTests = Array.from(
        new Set(
          (Array.isArray(parsed.detectedTests) ? parsed.detectedTests : [])
            .map((t) => String(t ?? '').trim().slice(0, 80))
            .filter(Boolean)
        )
      ).slice(0, 20);

      const extractedPatientName = String(parsed.extractedPatientName ?? '')
        .trim()
        .slice(0, 120);
      const clinicalNotes = String(parsed.clinicalNotes ?? '')
        .trim()
        .slice(0, 300);
      const summary =
        String(parsed.summary ?? '').trim().slice(0, 300) ||
        (matchedCategoryIds.length > 0
          ? `Matched ${matchedCategoryIds.length} test ${matchedCategoryIds.length === 1 ? 'category' : 'categories'} from your uploaded document.`
          : 'No specific diagnostic tests could be matched automatically. Please select categories manually.');

      res.json({
        matchedCategoryIds,
        detectedTests,
        extractedPatientName,
        clinicalNotes,
        summary,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err ?? '');
      console.error('[AI analyze-report error]:', msg);
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
        res.status(429).json({
          error: 'AI scanning rate limit reached right now. Please try again in a moment or select test categories manually.',
        });
        return;
      }
      if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        res.status(502).json({
          error: 'AI scanning could not authenticate with Gemini API. Please check GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (/400|INVALID_ARGUMENT/i.test(msg)) {
        res.status(400).json({
          error: 'The uploaded file could not be read clearly by AI. Please upload a clearer JPG, PNG, WebP photo, or PDF.',
        });
        return;
      }
      res.status(500).json({
        error: 'Unable to analyze this document with AI right now. You can still select test categories manually below.',
      });
    }
  });

  // Upload validated patient previous report/prescription file (stored off-Firestore to avoid 1 MiB doc blobs)
  app.post('/api/public/reports', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const rawName = String(body.fileName ?? 'patient-report').trim();
    const contentType = normalizeReportMimeType(rawName, String(body.contentType ?? ''));
    const dataBase64 = String(body.dataBase64 ?? '').replace(/^data:[^;]+;base64,/i, '').trim();

    if (!contentType || !ALLOWED_REPORT_TYPES.has(contentType)) {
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
    } catch (err) {
      console.error('[public report upload error]:', err);
      res.status(500).json({ error: 'Could not save the attached report file.' });
    }
  });

  // Admin-only report attach/replace upload: verifies Firebase ID token, active admin status, and appointment existence
  app.post('/api/admin/reports/:appointmentId', async (req: Request, res: Response) => {
    const appointmentId = String(req.params.appointmentId ?? '').trim();
    if (!SAFE_APPOINTMENT_ID_REGEX.test(appointmentId)) {
      res.status(400).json({ error: 'Invalid appointment ID.' });
      return;
    }

    const authHeader = req.headers.authorization;
    const signedInUser = await verifySignedInUserToken(authHeader);
    if (!signedInUser || !signedInUser.emailVerified || !authHeader) {
      res.status(401).json({ error: 'Verified administrator sign-in is required.' });
      return;
    }

    const firestoreBase = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;

    try {
      // Verify RBAC: either bootstrapped owner or active admin document readable with caller's token
      let authorized = signedInUser.email === BOOTSTRAPPED_OWNER_EMAIL;
      if (!authorized) {
        const adminRes = await fetch(`${firestoreBase}/admins/${encodeURIComponent(adminDocId(signedInUser.email))}`, {
          headers: { Authorization: authHeader },
        });
        if (adminRes.ok) {
          const adminJson = (await adminRes.json()) as {
            fields?: { active?: { booleanValue?: boolean }; email?: { stringValue?: string } };
          };
          authorized =
            adminJson.fields?.active?.booleanValue === true &&
            (adminJson.fields?.email?.stringValue ?? '').toLowerCase() === signedInUser.email;
        }
      }

      if (!authorized) {
        res.status(403).json({ error: 'Access denied. Authorized diagnostic center staff only.' });
        return;
      }

      // Ensure appointment exists before saving file
      const apptRes = await fetch(`${firestoreBase}/appointments/${encodeURIComponent(appointmentId)}`, {
        headers: { Authorization: authHeader },
      });
      if (apptRes.status === 404) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }
      if (!apptRes.ok) {
        res.status(403).json({ error: 'Unable to access this appointment record.' });
        return;
      }

      const body = req.body ?? {};
      const rawName = String(body.fileName ?? 'diagnostic-report').trim();
      const contentType = normalizeReportMimeType(rawName, String(body.contentType ?? ''));
      const dataBase64 = String(body.dataBase64 ?? '').replace(/^data:[^;]+;base64,/i, '').trim();

      if (!contentType || !ALLOWED_REPORT_TYPES.has(contentType)) {
        res.status(400).json({ error: 'Only PDF, JPG, PNG, or WebP report files are accepted.' });
        return;
      }
      if (!dataBase64) {
        res.status(400).json({ error: 'Selected report file appears empty.' });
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
          .slice(0, 180) || 'diagnostic-report';

      const reportKey = `rep_${crypto.randomBytes(16).toString('hex')}`;
      const destPath = path.resolve(REPORTS_DIR, reportKey);
      if (!destPath.startsWith(REPORTS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid report destination.' });
        return;
      }

      ensureReportsDir();
      fs.writeFileSync(destPath, buffer);

      res.status(201).json({
        reportKey,
        originalName: cleanName,
        contentType,
        sizeBytes: buffer.length,
      });
    } catch (err) {
      console.error('[admin report upload error]:', err);
      res.status(500).json({ error: 'Could not save the attached report file.' });
    }
  });

  // Shared authorized report download handler (Firestore rules enforce owner OR verified admin read access)
  const handleAuthorizedReportDownload = async (req: Request, res: Response) => {
    const appointmentId = String(req.params.appointmentId ?? '').trim();
    if (!SAFE_APPOINTMENT_ID_REGEX.test(appointmentId)) {
      res.status(400).json({ error: 'Invalid appointment ID.' });
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sign-in is required to download this report.' });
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
        res.status(403).json({ error: 'Access denied. You do not have permission to download this report.' });
        return;
      }
      if (firestoreRes.status === 404) {
        res.status(404).json({ error: 'Appointment not found.' });
        return;
      }
      if (!firestoreRes.ok) {
        res.status(502).json({ error: 'Unable to verify report authorization.' });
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
        res.status(404).json({
          error: 'Attached report file is not available on the server. Please use Replace Report to attach it again.',
        });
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
  };

  app.get('/api/admin/reports/:appointmentId', handleAuthorizedReportDownload);
  app.get('/api/reports/:appointmentId', handleAuthorizedReportDownload);

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Vite middleware in dev, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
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
