import mongoose from 'mongoose';

const alertSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    symbol: { type: String, required: true, trim: true, uppercase: true },
    condition: { type: String, enum: ['above', 'below'], required: true },
    targetPrice: { type: Number, required: true, min: 0 },
    note: { type: String, default: '', maxlength: 240 },
    notifyByEmail: { type: Boolean, default: true },
    notifyByPush: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
    triggeredAt: { type: Date, default: null },
    triggerPrice: { type: Number, default: null },
    emailDeliveryStatus: { type: String, enum: ['pending', 'sent', 'failed', 'skipped'], default: 'pending' },
    pushDeliveryStatus: { type: String, enum: ['pending', 'sent', 'partial', 'failed', 'skipped'], default: 'pending' },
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
    notifyByEmail: alert.notifyByEmail,
    notifyByPush: alert.notifyByPush,
    active: alert.active,
    triggeredAt: alert.triggeredAt,
    triggerPrice: alert.triggerPrice,
    emailDeliveryStatus: alert.emailDeliveryStatus,
    pushDeliveryStatus: alert.pushDeliveryStatus,
    createdAt: alert.createdAt,
  };
}
