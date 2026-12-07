import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  hashToken,
  refreshExpiryDate,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';

const DUMMY_HASH = bcrypt.hashSync('niftypulse-dummy-password', 12);

function publicUser(user) {
  return user.toPublic();
}

async function issueSession(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  const now = new Date();
  user.refreshTokens = user.refreshTokens.filter((item) => item.expiresAt > now);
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
  if (existing) throw new AppError('An account with this email already exists.', 409);
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
  });
  res.status(201).json({ success: true, ...(await issueSession(user)) });
}

export async function login(req, res) {
  const { email, password } = req.validated.body;
  const user = await User.findOne({ email });
  const hash = user?.passwordHash || DUMMY_HASH;
  const matches = await bcrypt.compare(password, hash);
  if (!user || !matches) throw new AppError('Email or password is incorrect.', 401);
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
  const { name } = req.validated.body;
  req.user.name = name;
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
