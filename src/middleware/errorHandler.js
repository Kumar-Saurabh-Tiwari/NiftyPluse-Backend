import mongoose from 'mongoose';
import { ZodError } from 'zod';

export function notFound(_req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Check the highlighted fields and try again.',
      details: err.flatten(),
    });
    return;
  }

  if (err?.code === 11000) {
    res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({ success: false, message: 'That record id is not valid.' });
    return;
  }

  const status = err.statusCode || err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    message: status >= 500 ? 'Something went wrong. Please try again.' : err.message,
    details: err.details,
    workspace: err.workspace,
  });
}
