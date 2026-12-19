import { GoogleGenAI } from '@google/genai';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '6mb',
    },
  },
};

function extractJsonObjectText(raw: string): string {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server configuration error: GEMINI_API_KEY is missing.' });
  }

  try {
    const body = req.body || {};
    const fileData = body.fileData || body.dataBase64;
    const mimeType = body.mimeType || body.contentType;
    const categories = body.categories;

    if (!fileData || !mimeType) {
      return res.status(400).json({ error: 'Missing fileData or mimeType' });
    }

    const base64Data = fileData.includes(',') ? fileData.split(',')[1] : fileData;
    const ai = new GoogleGenAI({ apiKey });

    const categoryList = Array.isArray(categories) && categories.length > 0
      ? categories.map((c: any) => `- ID: "${c.id}", Name: "${c.name}"`).join('\n')
      : 'None provided';

    const prompt = `Analyze this diagnostic lab prescription or medical report.
Match the requested or mentioned tests against these available diagnostic categories:
${categoryList}

Return ONLY a valid JSON object in this exact format without markdown or extra text:
{
  "matchedCategoryIds": ["id1", "id2"],
  "summary": "Brief 1-2 sentence summary of tests found"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        {
          role: 'user',
          parts: [
            { inlineData: { data: base64Data, mimeType } },
            { text: prompt },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const text = response.text || '{}';
    const jsonText = extractJsonObjectText(text);
    const parsed = JSON.parse(jsonText);

    return res.status(200).json({
      matchedCategoryIds: Array.isArray(parsed.matchedCategoryIds) ? parsed.matchedCategoryIds : [],
      summary: parsed.summary || '',
    });
  } catch (error: any) {
    console.error('AI Analyze Report Error:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to analyze document with AI.',
    });
  }
}
