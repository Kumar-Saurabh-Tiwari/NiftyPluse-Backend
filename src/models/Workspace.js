import mongoose from 'mongoose';

const watchlistItemSchema = new mongoose.Schema(
  {
    symbol: { type: String, required: true, trim: true, uppercase: true },
    type: { type: String, enum: ['index', 'stock'], required: true },
  },
  { _id: false }
);

const fundSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    category: { type: String, enum: ['Equity', 'Hybrid'], required: true },
    style: { type: String, required: true },
    schemeCode: { type: Number, required: true },
  },
  { _id: false }
);

const workspaceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    saved: { type: Boolean, default: false },
    pins: { type: [String], default: [] },
    watchlist: { type: [watchlistItemSchema], default: [] },
    fundPins: { type: [Number], default: [] },
    customFunds: { type: [fundSchema], default: [] },
    preferences: {
      theme: { type: String, enum: ['light', 'dark'], default: 'light' },
      compactMode: { type: Boolean, default: false },
      reducedMotion: { type: Boolean, default: false },
      autoRefresh: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const Workspace = mongoose.model('Workspace', workspaceSchema);

export function presentWorkspace(workspace) {
  return {
    saved: workspace.saved,
    updatedAt: workspace.updatedAt?.toISOString() ?? null,
    pins: workspace.pins,
    watchlist: workspace.watchlist.map((item) => ({ symbol: item.symbol, type: item.type })),
    fundPins: workspace.fundPins,
    customFunds: workspace.customFunds.map((fund) => ({
      name: fund.name,
      category: fund.category,
      style: fund.style,
      schemeCode: fund.schemeCode,
    })),
    preferences: {
      theme: workspace.preferences?.theme || 'light',
      compactMode: Boolean(workspace.preferences?.compactMode),
      reducedMotion: Boolean(workspace.preferences?.reducedMotion),
      autoRefresh: workspace.preferences?.autoRefresh !== false,
    },
  };
}
