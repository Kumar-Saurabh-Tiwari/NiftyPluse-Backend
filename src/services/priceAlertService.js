import { PriceAlert, presentAlert } from '../models/PriceAlert.js';
import { sendPriceAlertEmail } from './emailService.js';
import { sendPriceAlertPush } from './pushNotificationService.js';

export async function triggerPriceAlert(alert, user, triggerPrice) {
  const shouldEmail = alert.notifyByEmail && user.emailPreferences?.priceAlerts !== false;
  const shouldPush = alert.notifyByPush !== false && user.pushNotificationsEnabled === true;
  const claimed = await PriceAlert.findOneAndUpdate(
    { _id: alert._id, active: true },
    {
      $set: {
        active: false,
        triggeredAt: new Date(),
        triggerPrice,
        emailDeliveryStatus: shouldEmail ? 'pending' : 'skipped',
        pushDeliveryStatus: shouldPush ? 'pending' : 'skipped',
      },
    },
    { new: true }
  );
  if (!claimed) return null;

  const [emailStatus, pushStatus] = await Promise.all([
    shouldEmail
      ? sendPriceAlertEmail(user.email, {
        name: user.name,
        symbol: claimed.symbol,
        condition: claimed.condition,
        targetPrice: claimed.targetPrice,
        triggerPrice,
        note: claimed.note,
      }).then(() => 'sent').catch((error) => {
        console.error('Price alert email could not be delivered:', error.statusCode || 'provider error');
        return 'failed';
      })
      : Promise.resolve('skipped'),
    shouldPush
      ? sendPriceAlertPush(user._id, claimed, triggerPrice).catch((error) => {
        console.error('Price alert browser push could not be delivered:', error.statusCode || 'provider error');
        return 'failed';
      })
      : Promise.resolve('skipped'),
  ]);

  claimed.emailDeliveryStatus = emailStatus;
  claimed.pushDeliveryStatus = pushStatus;
  await claimed.save();
  return presentAlert(claimed);
}

export async function checkUserPriceAlerts(user, quotes) {
  const alerts = await PriceAlert.find({ user: user._id, active: true });
  const triggered = [];

  for (const alert of alerts) {
    const price = quotes.get(alert.symbol);
    if (price == null) continue;
    const hit = alert.condition === 'above' ? price >= alert.targetPrice : price <= alert.targetPrice;
    if (!hit) continue;
    const result = await triggerPriceAlert(alert, user, price);
    if (result) triggered.push(result);
  }

  return {
    triggered,
    emailFailures: triggered.filter((alert) => alert.emailDeliveryStatus === 'failed').length,
    pushFailures: triggered.filter((alert) => ['failed', 'partial'].includes(alert.pushDeliveryStatus)).length,
  };
}
