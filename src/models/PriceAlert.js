import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    symbol: { type: String, required: true, trim: true, uppercase: true },
    condition: { type: String, enum: ['above', 'below'], required: true },
    targetPrice: { type: Number, required: true, min: 0 },
    note: { type: String, default: '', maxlength: 240 },
    active: { type: Boolean, default: true },
    triggeredAt: { type: Date, default: null },
    triggerPrice: { type: Number, default: null },
  },
  { timestamps: true }
);

export const PriceAlert = mongoose.model('PriceAlert', alertSchema);

export function presentAlert(alert) {
  return {
    id: alert._id.toString(),
    symbol: alert.symbol,
    condition: alert.condition,
    targetPrice: alert.targetPrice,
    note: alert.note,
    active: alert.active,
    triggeredAt: alert.triggeredAt,
    triggerPrice: alert.triggerPrice,
    createdAt: alert.createdAt,
  };
}
