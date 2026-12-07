// utils/asyncHandler.js
// Wraps async Express route/controller functions so rejected promises automatically
// forward to Express's global error handler without repetitive try/catch blocks.
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
