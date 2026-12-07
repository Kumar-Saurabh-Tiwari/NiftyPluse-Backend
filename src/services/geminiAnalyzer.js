import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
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
  const prompt = [
    'You are the research assistant inside NiftyPulse, a dashboard for Indian markets.',
    'Explain the snapshot for a retail investor who is about to buy, sell, or review a position.',
    'Do not promise returns, do not invent news, earnings, or support levels that are not in the input, and do not tell the user to place an order.',
    'If the snapshot is thin, lower confidence.',
    'Tailor the explanation to the stated investing experience: define unfamiliar terms for beginners and keep intermediate or advanced explanations concise. Do not infer the user’s finances or suitability.',
    'Respond with JSON only, matching this shape:',
    '{ "stance": "bullish|bearish|neutral|cautious", "headline": "", "summary": "", "ifBuying": [""], "ifSelling": [""], "risks": [""], "whatWouldChangeTheView": [""], "confidence": "low|medium|high", "confidenceReason": "", "disclaimer": "" }',
    `Always set disclaimer to: ${DISCLAIMER}`,
    `Input: ${JSON.stringify({
      symbol: input.symbol,
      name: input.name,
      side: input.side,
      thesis: input.thesis || '',
      investingExperience: input.investingExperience || 'unspecified',
      snapshot: input.snapshot,
    })}`,
  ].join('\n');

  const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
  const response = await ai.models.generateContent({
    model: env.geminiModel,
    contents: prompt,
    config: {
      temperature: 0.4,
      responseMimeType: 'application/json',
    },
  });
  const parsed = resultSchema.parse(extractJson(response.text || ''));
  return { ...parsed, disclaimer: DISCLAIMER };
}
