import mongoose from 'mongoose';

const analysisSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    symbol: { type: String, required: true, uppercase: true },
    side: { type: String, enum: ['buy', 'sell', 'review'], required: true },
    thesis: { type: String, default: '' },
    investingExperience: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', null],
      default: null,
    },
    snapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    provider: { type: String, enum: ['gemini', 'rules'], required: true },
    cachedFrom: { type: mongoose.Schema.Types.ObjectId, default: null },
    result: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

analysisSchema.index({ user: 1, symbol: 1, createdAt: -1 });

export const Analysis = mongoose.model('Analysis', analysisSchema);

export function presentAnalysis(doc, { cached = false } = {}) {
  return {
    id: doc._id.toString(),
    symbol: doc.symbol,
    side: doc.side,
    thesis: doc.thesis,
    investingExperience: doc.investingExperience || null,
    snapshot: doc.snapshot,
    provider: doc.provider,
    cached,
    result: doc.result,
    createdAt: doc.createdAt,
  };
}
