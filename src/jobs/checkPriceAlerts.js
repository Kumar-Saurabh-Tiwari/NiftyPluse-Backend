import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import { checkActivePriceAlerts } from '../services/priceAlertMonitor.js';

try {
  await connectDb();
  const result = await checkActivePriceAlerts();
  console.info(
    `Background price alert check complete: ${result.triggered} triggered across ${result.checked} symbols${result.skipped ? ` (${result.skipped})` : ''}.`
  );
} catch (error) {
  console.error('Background price alert check could not complete:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
