import { createApp } from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import { checkActivePriceAlerts } from './services/priceAlertMonitor.js';

try {
  await connectDb();
} catch (error) {
  console.error('Could not connect to MongoDB.');
  console.error(`MONGO_URI=${env.mongoUri}`);
  console.error(error.message);
  console.error('Start MongoDB locally, or put an Atlas connection string in NiftyPluse-Backend/.env');
  process.exit(1);
}

const app = createApp();
app.listen(env.port, () => {
  console.log(`NiftyPulse API listening on http://localhost:${env.port}`);
  console.log(`AI provider: ${env.geminiApiKey ? env.geminiModel : 'rules fallback (set GEMINI_API_KEY)'}`);
  if (!env.isProduction) {
    const timer = setInterval(() => {
      checkActivePriceAlerts().catch((error) => {
        console.error('Background price alert check failed:', error.message);
      });
    }, 5 * 60 * 1000);
    timer.unref();
  }
});
