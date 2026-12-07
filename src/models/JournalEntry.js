import mongoose from 'mongoose';

const journalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    symbol: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, default: '', trim: true },
    side: { type: String, enum: ['buy', 'sell'], required: true },
    quantity: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    thesis: { type: String, default: '', maxlength: 1000 },
    target: { type: Number, default: null },
    stop: { type: Number, default: null },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    closedPrice: { type: Number, default: null },
    outcomeNote: { type: String, default: '', maxlength: 500 },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const JournalEntry = mongoose.model('JournalEntry', journalSchema);

export function presentJournal(entry) {
  return {
    id: entry._id.toString(),
    symbol: entry.symbol,
    name: entry.name,
    side: entry.side,
    quantity: entry.quantity,
    price: entry.price,
    thesis: entry.thesis,
    target: entry.target,
    stop: entry.stop,
    status: entry.status,
    closedPrice: entry.closedPrice,
    outcomeNote: entry.outcomeNote,
    closedAt: entry.closedAt,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}
