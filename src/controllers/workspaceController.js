import { presentWorkspace, Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/AppError.js';

async function getOrCreate(userId) {
  const existing = await Workspace.findOne({ user: userId });
  if (existing) return existing;
  return Workspace.create({ user: userId });
}

export async function getWorkspace(req, res) {
  const workspace = await getOrCreate(req.user._id);
  res.json({ success: true, workspace: presentWorkspace(workspace) });
}

export async function saveWorkspace(req, res) {
  const workspace = await getOrCreate(req.user._id);
  const { baseUpdatedAt, ...next } = req.validated.body;
  if (workspace.saved && baseUpdatedAt) {
    const base = new Date(baseUpdatedAt).getTime();
    if (Number.isFinite(base) && base !== workspace.updatedAt.getTime()) {
      throw Object.assign(new AppError('Your workspace was updated on another device. The latest copy was loaded.', 409), {
        workspace: presentWorkspace(workspace),
      });
    }
  }

  workspace.saved = true;
  workspace.pins = next.pins.map((symbol) => symbol.toUpperCase());
  workspace.watchlist = next.watchlist.map((item) => ({
    symbol: item.symbol.toUpperCase(),
    type: item.type,
  }));
  workspace.fundPins = next.fundPins;
  workspace.customFunds = next.customFunds;
  workspace.preferences = next.preferences;
  workspace.markModified('preferences');
  await workspace.save();
  res.json({ success: true, workspace: presentWorkspace(workspace) });
}
