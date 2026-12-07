import { JournalEntry, presentJournal } from '../models/JournalEntry.js';
import { AppError } from '../utils/AppError.js';

export async function listJournal(req, res) {
  const entries = await JournalEntry.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, entries: entries.map(presentJournal) });
}

export async function createJournal(req, res) {
  const body = req.validated.body;
  const entry = await JournalEntry.create({
    user: req.user._id,
    ...body,
    symbol: body.symbol.toUpperCase(),
    target: body.target ?? null,
    stop: body.stop ?? null,
  });
  res.status(201).json({ success: true, entry: presentJournal(entry) });
}

export async function updateJournal(req, res) {
  const entry = await JournalEntry.findOne({ _id: req.validated.params.id, user: req.user._id });
  if (!entry) throw new AppError('Journal entry not found.', 404);
  const body = req.validated.body;
  if (body.status === 'closed') {
    entry.status = 'closed';
    entry.closedPrice = body.closedPrice ?? entry.closedPrice;
    entry.outcomeNote = body.outcomeNote ?? entry.outcomeNote;
    entry.closedAt = new Date();
  } else if (body.status === 'open') {
    entry.status = 'open';
    entry.closedAt = null;
  }
  if (body.thesis != null) entry.thesis = body.thesis;
  if (body.target !== undefined) entry.target = body.target;
  if (body.stop !== undefined) entry.stop = body.stop;
  await entry.save();
  res.json({ success: true, entry: presentJournal(entry) });
}

export async function deleteJournal(req, res) {
  const deleted = await JournalEntry.findOneAndDelete({ _id: req.validated.params.id, user: req.user._id });
  if (!deleted) throw new AppError('Journal entry not found.', 404);
  res.json({ success: true });
}
