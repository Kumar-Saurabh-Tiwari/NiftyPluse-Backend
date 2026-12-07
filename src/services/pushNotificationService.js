import { sendNotification, setVapidDetails } from 'web-push';
import { env } from '../config/env.js';
import { PushSubscription } from '../models/PushSubscription.js';
import { User } from '../models/User.js';

export function webPushConfigured() {
  return Boolean(env.webPushPublicKey && env.webPushPrivateKey && env.webPushSubject);
}

if (webPushConfigured()) {
  setVapidDetails(
    env.webPushSubject,
    env.webPushPublicKey,
    env.webPushPrivateKey
  );
}

export function createAlertPushPayload(alert, triggerPrice) {
  const origin = env.clientOrigins[0] || 'http://localhost:5173';
  const formatPrice = (price) => new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(price);
  return {
    title: `${alert.symbol} price alert`,
    body: `${alert.symbol} crossed ${alert.condition} ${formatPrice(alert.targetPrice)} at ${formatPrice(triggerPrice)}.`,
    tag: `niftypulse-alert-${alert._id}`,
    url: new URL('/#decision-desk', origin).toString(),
  };
}

export async function sendPriceAlertPush(userId, alert, triggerPrice) {
  if (!webPushConfigured()) return 'skipped';

  const user = await User.findById(userId).select('pushNotificationsEnabled');
  if (!user?.pushNotificationsEnabled) return 'skipped';

  const subscriptions = await PushSubscription.find({ user: userId });
  if (subscriptions.length === 0) return 'skipped';

  const payload = JSON.stringify(createAlertPushPayload(alert, triggerPrice));
  let delivered = 0;
  let failed = 0;

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: subscription.keys,
          },
          payload
        );
        delivered += 1;
      } catch (error) {
        const statusCode = error.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscription.deleteOne({ _id: subscription._id });
          return;
        }
        failed += 1;
        console.error('Browser push delivery failed:', statusCode || 'provider error');
      }
    })
  );

  if (delivered > 0 && failed > 0) return 'partial';
  if (delivered > 0) return 'sent';
  return failed > 0 ? 'failed' : 'skipped';
}
