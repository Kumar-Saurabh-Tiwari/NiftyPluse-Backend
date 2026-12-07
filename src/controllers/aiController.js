import { Analysis, presentAnalysis } from '../models/Analysis.js';
import { analyzeWithGemini, geminiConfigured } from '../services/geminiAnalyzer.js';
import { analyzeWithRules } from '../services/rulesAnalyzer.js';

const CACHE_MS = 15 * 60 * 1000;

function priceClose(left, right) {
  if (left == null || right == null || left === 0) return false;
  return Math.abs(left - right) / Math.abs(left) <= 0.005;
}

export async function analyze(req, res) {
  const input = req.validated.body;
  const symbol = input.symbol.toUpperCase();
  const thesis = input.thesis?.trim() || '';
  const investingExperience = req.user.investingExperience || null;
  const since = new Date(Date.now() - CACHE_MS);
  const recent = await Analysis.find({
    user: req.user._id,
    symbol,
    side: input.side,
    thesis,
    investingExperience,
    provider: geminiConfigured() ? 'gemini' : 'rules',
    createdAt: { $gte: since },
  })
    .sort({ createdAt: -1 })
    .limit(5);

  const cached = recent.find((item) => priceClose(item.snapshot?.price, input.snapshot?.price));
  if (cached) {
    res.json({ success: true, analysis: presentAnalysis(cached, { cached: true }) });
    return;
  }

  let provider = 'rules';
  let result;
  if (geminiConfigured()) {
    try {
      result = await analyzeWithGemini({ ...input, symbol, thesis, investingExperience });
      provider = 'gemini';
    } catch (error) {
      console.error('Gemini analyzer failed, using rules fallback:', error.message);
      result = analyzeWithRules({ ...input, symbol, thesis, investingExperience });
    }
  } else {
    result = analyzeWithRules({ ...input, symbol, thesis, investingExperience });
  }

  const saved = await Analysis.create({
    user: req.user._id,
    symbol,
    side: input.side,
    thesis,
    investingExperience,
    snapshot: input.snapshot || {},
    provider,
    result,
  });
  res.status(201).json({ success: true, analysis: presentAnalysis(saved) });
}

export async function listAnalyses(req, res) {
  const filter = { user: req.user._id };
  if (req.validated.query.symbol) filter.symbol = req.validated.query.symbol.toUpperCase();
  const items = await Analysis.find(filter).sort({ createdAt: -1 }).limit(20);
  res.json({ success: true, analyses: items.map((item) => presentAnalysis(item)) });
}
