import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import { sendDailyMarketDigests } from '../services/marketDigestService.js';

try {
  await connectDb();
  const result = await sendDailyMarketDigests();
  console.info(`Daily NiftyPulse digest complete: ${result.sent} sent, ${result.failed} failed, ${result.skipped} skipped.`);
  if (result.failed > 0) process.exitCode = 1;
} catch (error) {
  console.error('Daily NiftyPulse digest could not complete:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
