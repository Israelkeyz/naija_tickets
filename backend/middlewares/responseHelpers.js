// middleware/responseHelpers.js
// Attaches standardized response helper methods onto Express's `res` object.
// Usage in controllers:
//   return res.ok(data, "Profile updated");
//   return res.created(user, "Account registered");
//   return res.fail("Invalid credentials", 401, "INVALID_CREDENTIALS");
export function responseHelpers(req, res, next) {
  // Success response helper (default 200 OK)
  res.ok = function (
    data = null,
    message = "Success",
    statusCode = 200,
    meta = undefined,
  ) {
    const payload = {
      success: true,
      message,
      data,
    };
    if (meta !== undefined) {
      payload.meta = meta;
    }
    return res.status(statusCode).json(payload);
  };

  // Created resource helper (201 Created)
  res.created = function (
    data = null,
    message = "Created successfully",
    meta = undefined,
  ) {
    return res.ok(data, message, 201, meta);
  };

  // Failure response helper (default 400 Bad Request)
  res.fail = function (
    message = "Request failed",
    statusCode = 400,
    code = "BAD_REQUEST",
    details = null,
  ) {
    const payload = {
      success: false,
      message,
      error: {
        code,
        ...(details ? { details } : {}),
      },
    };
    return res.status(statusCode).json(payload);
  };

  next();
}
