import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { brevoConfigured, sendCodeEmail } from '../services/emailService.js';
import {
  hashToken,
  refreshExpiryDate,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

const DUMMY_HASH = bcrypt.hashSync('niftypulse-dummy-password', 12);
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function createCode() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashCode(code) {
  return crypto.createHmac('sha256', env.jwtAccessSecret).update(code).digest('hex');
}

function codeMatches(code, storedHash) {
  if (!storedHash) return false;
  const provided = Buffer.from(hashCode(code), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return provided.length === stored.length && crypto.timingSafeEqual(provided, stored);
}

function publicUser(user) {
  return user.toPublic();
}

async function issueSession(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const now = new Date();
  user.refreshTokens = user.refreshTokens.filter((item) => item.expiresAt > now);
  user.loginOtpHash = null;
  user.loginOtpExpiresAt = null;
  user.loginOtpAttempts = 0;
  user.refreshTokens.push({ tokenHash: hashToken(refreshToken), expiresAt: refreshExpiryDate() });
  if (user.refreshTokens.length > 5) {
    user.refreshTokens = user.refreshTokens.slice(-5);
  }
  await user.save();
  return { user: publicUser(user), accessToken, refreshToken };
}

export async function register(req, res) {
  const { name, email, password } = req.validated.body;
  const existing = await User.findOne({ email });
  if (existing) throw new AppError('An account with this email already exists. Use resend verification if it is not verified.', 409);

  const code = createCode();
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    emailVerified: false,
    emailVerificationCodeHash: hashCode(code),
    emailVerificationExpiresAt: new Date(Date.now() + CODE_TTL_MS),
    emailVerificationAttempts: 0,
  });
  try {
    await sendCodeEmail(email, code, 'verify');
  } catch (error) {
    console.error('Could not send account verification email:', error.statusCode || 'provider error');
    const reason = error instanceof AppError
      ? error.message
      : 'Check the Brevo API key, sender configuration, and server IP authorization.';
    throw new AppError(`Your account was created, but the verification email could not be sent. ${reason}`, 503);
  }
  res.status(201).json({
    success: true,
    verificationRequired: true,
    message: 'Check your email for a verification code. It expires in 10 minutes.',
  });
}

export async function verifyEmail(req, res) {
  const { email, code } = req.validated.body;
  const user = await User.findOne({ email });
  if (!user || user.emailVerified !== false || !user.emailVerificationCodeHash || !user.emailVerificationExpiresAt || user.emailVerificationExpiresAt <= new Date()) {
    throw new AppError('That verification code is invalid or expired. Request a new code and try again.', 400);
  }
  if (user.emailVerificationAttempts >= MAX_OTP_ATTEMPTS) {
    user.emailVerificationCodeHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();
    throw new AppError('Too many incorrect codes. Request a new verification code.', 429);
  }
  if (!codeMatches(code, user.emailVerificationCodeHash)) {
    user.emailVerificationAttempts += 1;
    if (user.emailVerificationAttempts >= MAX_OTP_ATTEMPTS) {
      user.emailVerificationCodeHash = null;
      user.emailVerificationExpiresAt = null;
    }
    await user.save();
    throw new AppError('That verification code is incorrect. Check it and try again.', 400);
  }
  user.emailVerified = true;
  user.emailVerificationCodeHash = null;
  user.emailVerificationExpiresAt = null;
  user.emailVerificationAttempts = 0;
  await user.save();
  res.json({ success: true, ...(await issueSession(user)) });
}

export async function resendVerification(req, res) {
  const { email } = req.validated.body;
  const user = await User.findOne({ email, emailVerified: false });
  if (user) {
    const code = createCode();
    user.emailVerificationCodeHash = hashCode(code);
    user.emailVerificationExpiresAt = new Date(Date.now() + CODE_TTL_MS);
    user.emailVerificationAttempts = 0;
    await user.save();
    await sendCodeEmail(email, code, 'verify');
  }
  res.json({ success: true, message: 'If that account needs verification, a new code has been sent.' });
}

export async function requestLoginOtp(req, res) {
  const { email } = req.validated.body;
  const user = await User.findOne({ email, emailVerified: { $ne: false } });
  if (user) {
    const code = createCode();
    user.loginOtpHash = hashCode(code);
    user.loginOtpExpiresAt = new Date(Date.now() + CODE_TTL_MS);
    user.loginOtpAttempts = 0;
    await user.save();
    try {
      await sendCodeEmail(email, code, 'login');
    } catch (error) {
      user.loginOtpHash = null;
      user.loginOtpExpiresAt = null;
      await user.save();
      throw error;
    }
  }
  res.json({ success: true, message: 'If a verified account exists, a sign-in code has been sent.' });
}

export async function verifyLoginOtp(req, res) {
  const { email, code } = req.validated.body;
  const user = await User.findOne({ email, emailVerified: { $ne: false } });
  if (!user || !user.loginOtpHash || !user.loginOtpExpiresAt || user.loginOtpExpiresAt <= new Date()) {
    throw new AppError('That sign-in code is invalid or expired. Request a new code and try again.', 401);
  }
  if (user.loginOtpAttempts >= MAX_OTP_ATTEMPTS) {
    user.loginOtpHash = null;
    user.loginOtpExpiresAt = null;
    await user.save();
    throw new AppError('Too many incorrect codes. Request a new sign-in code.', 429);
  }
  if (!codeMatches(code, user.loginOtpHash)) {
    user.loginOtpAttempts += 1;
    if (user.loginOtpAttempts >= MAX_OTP_ATTEMPTS) {
      user.loginOtpHash = null;
      user.loginOtpExpiresAt = null;
    }
    await user.save();
    throw new AppError('That sign-in code is incorrect. Check it and try again.', 401);
  }
  res.json({ success: true, ...(await issueSession(user)) });
}

export async function getEmailPreferences(req, res) {
  res.json({
    success: true,
    emailConfigured: brevoConfigured(),
    preferences: {
      priceAlerts: req.user.emailPreferences?.priceAlerts !== false,
      marketDigest: req.user.emailPreferences?.marketDigest !== false,
      fundUpdates: req.user.emailPreferences?.fundUpdates !== false,
    },
  });
}

export async function updateEmailPreferences(req, res) {
  req.user.emailPreferences = req.validated.body;
  req.user.markModified('emailPreferences');
  await req.user.save();
  res.json({
    success: true,
    preferences: {
      priceAlerts: req.user.emailPreferences.priceAlerts,
      marketDigest: req.user.emailPreferences.marketDigest,
      fundUpdates: req.user.emailPreferences.fundUpdates,
    },
  });
}

export async function login(req, res) {
  const { email, password } = req.validated.body;
  const existing = await User.findOne({ email });
  const hash = existing?.passwordHash || DUMMY_HASH;
  const matches = await bcrypt.compare(password, hash);
  if (!existing || !matches) throw new AppError('Email or password is incorrect.', 401);
  if (existing.emailVerified === false) {
    throw new AppError('Please verify your email before signing in. Request a new verification code.', 403);
  }
  const user = existing;
  res.json({ success: true, ...(await issueSession(user)) });
}

export async function refresh(req, res) {
  const { refreshToken } = req.validated.body;
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Your session expired. Sign in again.', 401);
  }
  if (payload.type !== 'refresh') throw new AppError('Your session expired. Sign in again.', 401);
  const user = await User.findById(payload.sub);
  const tokenHash = hashToken(refreshToken);
  const stored = user?.refreshTokens.find((item) => item.tokenHash === tokenHash && item.expiresAt > new Date());
  if (!user || !stored) throw new AppError('Your session expired. Sign in again.', 401);
  user.refreshTokens = user.refreshTokens.filter((item) => item.tokenHash !== tokenHash);
  await user.save();
  res.json({ success: true, ...(await issueSession(user)) });
}

export async function logout(req, res) {
  const refreshToken = req.validated.body.refreshToken;
  if (refreshToken && req.user) {
    const tokenHash = hashToken(refreshToken);
    req.user.refreshTokens = req.user.refreshTokens.filter((item) => item.tokenHash !== tokenHash);
    await req.user.save();
  }
  res.json({ success: true });
}

export async function me(req, res) {
  res.json({ success: true, user: publicUser(req.user) });
}

export async function updateMe(req, res) {
  const { name, investingExperience } = req.validated.body;
  if (name !== undefined) req.user.name = name;
  if (investingExperience !== undefined) req.user.investingExperience = investingExperience;
  await req.user.save();
  res.json({ success: true, user: publicUser(req.user) });
}

export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.validated.body;
  const matches = await bcrypt.compare(currentPassword, req.user.passwordHash);
  if (!matches) throw new AppError('Current password is incorrect.', 401);
  req.user.passwordHash = await bcrypt.hash(newPassword, 12);
  req.user.refreshTokens = [];
  await req.user.save();
  res.json({ success: true, ...(await issueSession(req.user)) });
}
