/** Express 4 ignores rejected promises, which leaves the request hanging. Forward them to next(). */
export const asyncRoute = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
