import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';

export async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw new AppError('Sign in to continue.', 401);
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);
    if (!user) throw new AppError('Sign in to continue.', 401);
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError('Your session expired. Sign in again.', 401));
  }
}
