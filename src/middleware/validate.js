import { AppError } from '../utils/AppError.js';

export function validate(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse({
      body: req.body ?? {},
      query: req.query ?? {},
      params: req.params ?? {},
    });
    if (!parsed.success) {
      next(new AppError('Check the highlighted fields and try again.', 400, parsed.error.flatten()));
      return;
    }
    req.validated = parsed.data;
    next();
  };
}
