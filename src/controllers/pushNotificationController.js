import { PushSubscription } from '../models/PushSubscription.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { webPushConfigured } from '../services/pushNotificationService.js';

export async function getPushSettings(req, res) {
  const subscriptions = await PushSubscription.countDocuments({ user: req.user._id });
  res.json({
    success: true,
    configured: webPushConfigured(),
    enabled: webPushConfigured() && req.user.pushNotificationsEnabled === true && subscriptions > 0,
    subscriptions,
  });
}

export async function getVapidPublicKey(_req, res) {
  if (!webPushConfigured()) {
    throw new AppError('Browser push notifications are not configured on the backend.', 503);
  }
  res.json({ success: true, publicKey: env.webPushPublicKey });
}

export async function subscribePush(req, res) {
  if (!webPushConfigured()) {
    throw new AppError('Browser push notifications are not configured on the backend.', 503);
  }

  const { endpoint, keys } = req.validated.body;
  await PushSubscription.findOneAndUpdate(
    { endpoint },
    { $set: { user: req.user._id, endpoint, keys } },
    { upsert: true, new: true, runValidators: true }
  );
  req.user.pushNotificationsEnabled = true;
  await req.user.save();
  res.status(201).json({ success: true, enabled: true });
}

export async function disablePush(req, res) {
  await PushSubscription.deleteMany({ user: req.user._id });
  req.user.pushNotificationsEnabled = false;
  await req.user.save();
  res.json({ success: true, enabled: false });
}

export async function removeCurrentSubscription(req, res) {
  await PushSubscription.deleteOne({
    user: req.user._id,
    endpoint: req.validated.body.endpoint,
  });
  const remaining = await PushSubscription.countDocuments({ user: req.user._id });
  if (remaining === 0 && req.user.pushNotificationsEnabled) {
    req.user.pushNotificationsEnabled = false;
    await req.user.save();
  }
  res.json({ success: true, enabled: remaining > 0 });
}
