import { PriceAlert, presentAlert } from '../models/PriceAlert.js';
import { AppError } from '../utils/AppError.js';

export async function listAlerts(req, res) {
  const alerts = await PriceAlert.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, alerts: alerts.map(presentAlert) });
}

export async function createAlert(req, res) {
  const body = req.validated.body;
  const alert = await PriceAlert.create({
    user: req.user._id,
    symbol: body.symbol.toUpperCase(),
    condition: body.condition,
    targetPrice: body.targetPrice,
    note: body.note || '',
  });
  res.status(201).json({ success: true, alert: presentAlert(alert) });
}

export async function deleteAlert(req, res) {
  const deleted = await PriceAlert.findOneAndDelete({ _id: req.validated.params.id, user: req.user._id });
  if (!deleted) throw new AppError('Alert not found.', 404);
  res.json({ success: true });
}

export async function checkAlerts(req, res) {
  const quotes = new Map(
    req.validated.body.quotes.map((quote) => [quote.symbol.toUpperCase(), quote.price])
  );
  const alerts = await PriceAlert.find({ user: req.user._id, active: true });
  const triggered = [];
  for (const alert of alerts) {
    const price = quotes.get(alert.symbol);
    if (price == null) continue;
    const hit = alert.condition === 'above' ? price >= alert.targetPrice : price <= alert.targetPrice;
    if (!hit) continue;
    alert.active = false;
    alert.triggeredAt = new Date();
    alert.triggerPrice = price;
    await alert.save();
    triggered.push(presentAlert(alert));
  }
  res.json({ success: true, triggered });
}
