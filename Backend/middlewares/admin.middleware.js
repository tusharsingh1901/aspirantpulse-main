/** Requires verifyJWT first. Allows role ADMIN only. */
export const requireAdmin = (req, res, next) => {
  if (!req.user) {
    return res.status(403).json({
      message: 'UNAUTHORIZED',
      success: false,
    });
  }

  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({
      message: 'ADMIN_REQUIRED',
      success: false,
    });
  }

  next();
};
