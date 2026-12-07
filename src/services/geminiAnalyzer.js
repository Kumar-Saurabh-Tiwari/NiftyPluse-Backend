import { z } from 'zod';
import { env } from '../config/env.js';

const resultSchema = z.object({
  stance: z.enum(['bullish', 'bearish', 'neutral', 'cautious']),
  headline: z.string().min(1).max(240),
  summary: z.string().min(1).max(1200),
  ifBuying: z.array(z.string().min(1).max(400)).min(1).max(6),
  ifSelling: z.array(z.string().min(1).max(400)).min(1).max(6),
  risks: z.array(z.string().min(1).max(400)).min(1).max(6),
  whatWouldChangeTheView: z.array(z.string().min(1).max(400)).min(1).max(6),
  confidence: z.enum(['low', 'medium', 'high']),
  confidenceReason: z.string().min(1).max(400),
  disclaimer: z.string().min(1).max(400),
});

const DISCLAIMER =
  'Educational context only. NiftyPulse does not place orders and this is not a recommendation to buy or sell.';

function extractJson(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : trimmed;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  return JSON.parse(candidate.slice(start, end + 1));
}

export function geminiConfigured() {
  return Boolean(env.geminiApiKey);
}

export async function analyzeWithGemini(input) {
  const prompt = {
    role: 'user',
    parts: [
      {
        text: [
          'You are the research assistant inside NiftyPulse, a dashboard for Indian markets.',
          'Explain the snapshot for a retail investor who is about to buy, sell, or review a position.',
          'Do not promise returns, do not invent news, earnings, or support levels that are not in the input, and do not tell the user to place an order.',
          'If the snapshot is thin, lower confidence.',
          'Respond with JSON only, matching this shape:',
          '{ "stance": "bullish|bearish|neutral|cautious", "headline": "", "summary": "", "ifBuying": [""], "ifSelling": [""], "risks": [""], "whatWouldChangeTheView": [""], "confidence": "low|medium|high", "confidenceReason": "", "disclaimer": "" }',
          `Always set disclaimer to: ${DISCLAIMER}`,
          `Input: ${JSON.stringify({
            symbol: input.symbol,
            name: input.name,
            side: input.side,
            thesis: input.thesis || '',
            snapshot: input.snapshot,
          })}`,
        ].join('\n'),
      },
    ],
  };

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel)}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [prompt],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Gemini request failed (${response.status}): ${detail.slice(0, 300)}`);
  }

  const payload = await response.json();
  const text = payload?.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('\n') || '';
  const parsed = resultSchema.parse(extractJson(text));
  return { ...parsed, disclaimer: DISCLAIMER };
}
