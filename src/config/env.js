import dotenv from 'dotenv';

dotenv.config();

function required(name, fallback) {
  const value = process.env[name]?.trim();
  if (value) return value;
  if (fallback !== undefined && process.env.NODE_ENV !== 'production') return fallback;
  throw new Error(`Missing required environment variable ${name}`);
}

const nodeEnv = process.env.NODE_ENV?.trim() || 'development';

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(process.env.PORT || 5000),
  mongoUri: required('MONGO_URI', 'mongodb://127.0.0.1:27017/niftypulse'),
  jwtAccessSecret: required('JWT_ACCESS_SECRET', 'dev-access-secret-change-me'),
  jwtRefreshSecret: required('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-me'),
  jwtAccessExpires: process.env.JWT_ACCESS_EXPIRES?.trim() || '15m',
  jwtRefreshExpires: process.env.JWT_REFRESH_EXPIRES?.trim() || '7d',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-2.0-flash',
  brevoApiKey: process.env.BREVO_API_KEY?.trim() || '',
  brevoSenderEmail: process.env.BREVO_SENDER_EMAIL?.trim() || '',
  brevoSenderName: process.env.BREVO_SENDER_NAME?.trim() || 'NiftyPulse',
  webPushPublicKey: process.env.WEB_PUSH_PUBLIC_KEY?.trim() || '',
  webPushPrivateKey: process.env.WEB_PUSH_PRIVATE_KEY?.trim() || '',
  webPushSubject: process.env.WEB_PUSH_SUBJECT?.trim() || '',
};
