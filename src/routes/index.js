import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as auth from '../controllers/authController.js';
import * as workspace from '../controllers/workspaceController.js';
import * as journal from '../controllers/journalController.js';
import * as alerts from '../controllers/alertController.js';
import * as ai from '../controllers/aiController.js';
import * as pushNotifications from '../controllers/pushNotificationController.js';
import { mongoState } from '../config/db.js';
import { geminiConfigured } from '../services/geminiAnalyzer.js';
import { brevoConfigured } from '../services/emailService.js';
import { webPushConfigured } from '../services/pushNotificationService.js';
import {
  analyzeSchema,
  checkAlertsSchema,
  createAlertSchema,
  createJournalSchema,
  emailCodeRequestSchema,
  emailCodeVerifySchema,
  emailPreferencesSchema,
  pushEndpointSchema,
  pushSubscriptionSchema,
  idParamsSchema,
  listAnalysisSchema,
  loginSchema,
  logoutSchema,
  passwordSchema,
  refreshSchema,
  registerSchema,
  updateJournalSchema,
  updateMeSchema,
  workspaceSchema,
} from './schemas.js';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many sign-in attempts. Wait a few minutes and try again.' },
});

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Analyzer limit reached. Wait a few minutes before the next reading.' },
});

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many code requests. Wait a few minutes before trying again.' },
});

export function apiRouter() {
  const router = Router();

  router.get('/health', (_req, res) => {
    res.json({
      success: true,
      service: 'niftypulse-api',
      mongo: mongoState(),
      ai: geminiConfigured() ? 'gemini' : 'rules',
      email: brevoConfigured() ? 'brevo' : 'off',
      browserPush: webPushConfigured() ? 'configured' : 'off',
    });
  });

  router.post('/auth/register', authLimiter, validate(registerSchema), asyncHandler(auth.register));
  router.post('/auth/login', authLimiter, validate(loginSchema), asyncHandler(auth.login));
  router.post('/auth/verify-email', otpLimiter, validate(emailCodeVerifySchema), asyncHandler(auth.verifyEmail));
  router.post('/auth/resend-verification', otpLimiter, validate(emailCodeRequestSchema), asyncHandler(auth.resendVerification));
  router.post('/auth/request-otp', otpLimiter, validate(emailCodeRequestSchema), asyncHandler(auth.requestLoginOtp));
  router.post('/auth/verify-otp', authLimiter, validate(emailCodeVerifySchema), asyncHandler(auth.verifyLoginOtp));
  router.post('/auth/refresh', authLimiter, validate(refreshSchema), asyncHandler(auth.refresh));
  router.post('/auth/logout', requireAuth, validate(logoutSchema), asyncHandler(auth.logout));
  router.get('/auth/me', requireAuth, asyncHandler(auth.me));
  router.patch('/auth/me', requireAuth, validate(updateMeSchema), asyncHandler(auth.updateMe));
  router.post('/auth/password', requireAuth, validate(passwordSchema), asyncHandler(auth.changePassword));
  router.get('/notifications/preferences', requireAuth, asyncHandler(auth.getEmailPreferences));
  router.put('/notifications/preferences', requireAuth, validate(emailPreferencesSchema), asyncHandler(auth.updateEmailPreferences));
  router.get('/notifications/push', requireAuth, asyncHandler(pushNotifications.getPushSettings));
  router.get('/notifications/push/public-key', requireAuth, asyncHandler(pushNotifications.getVapidPublicKey));
  router.post('/notifications/push/subscriptions', requireAuth, validate(pushSubscriptionSchema), asyncHandler(pushNotifications.subscribePush));
  router.delete('/notifications/push/subscriptions/current', requireAuth, validate(pushEndpointSchema), asyncHandler(pushNotifications.removeCurrentSubscription));
  router.delete('/notifications/push/subscriptions', requireAuth, asyncHandler(pushNotifications.disablePush));

  router.get('/workspace', requireAuth, asyncHandler(workspace.getWorkspace));
  router.put('/workspace', requireAuth, validate(workspaceSchema), asyncHandler(workspace.saveWorkspace));

  router.get('/journal', requireAuth, asyncHandler(journal.listJournal));
  router.post('/journal', requireAuth, validate(createJournalSchema), asyncHandler(journal.createJournal));
  router.patch('/journal/:id', requireAuth, validate(updateJournalSchema), asyncHandler(journal.updateJournal));
  router.delete('/journal/:id', requireAuth, validate(idParamsSchema), asyncHandler(journal.deleteJournal));

  router.get('/alerts', requireAuth, asyncHandler(alerts.listAlerts));
  router.post('/alerts', requireAuth, validate(createAlertSchema), asyncHandler(alerts.createAlert));
  router.delete('/alerts/:id', requireAuth, validate(idParamsSchema), asyncHandler(alerts.deleteAlert));
  router.post('/alerts/check', requireAuth, validate(checkAlertsSchema), asyncHandler(alerts.checkAlerts));

  router.post('/ai/analyze', requireAuth, aiLimiter, validate(analyzeSchema), asyncHandler(ai.analyze));
  router.get('/ai/history', requireAuth, validate(listAnalysisSchema), asyncHandler(ai.listAnalyses));

  return router;
}
