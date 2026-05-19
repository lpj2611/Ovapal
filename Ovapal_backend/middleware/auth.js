const jwt = require('jsonwebtoken');

module.exports = function (req, res, next) {
  try {
    let payload = null;

    // 1) Try access token from Authorization header: "Bearer <token>"
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      if (token) {
        try {
          payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
        } catch (err) {
          console.warn('Access token verify failed, will try refresh token:', err.message);
        }
      }
    }

    // 2) If that failed, try refresh token cookie
    if (!payload && req.cookies && req.cookies.refreshToken) {
      try {
        const refreshPayload = jwt.verify(
          req.cookies.refreshToken,
          process.env.JWT_REFRESH_SECRET
        );
        // keep same shape the rest of the app expects
        payload = {
          id: refreshPayload.id,
          email: refreshPayload.email,
        };
      } catch (err) {
        console.warn('Refresh token verify failed:', err.message);
      }
    }

    // 3) If we still don't have a user, reject
    if (!payload) {
      return res.status(401).json({ message: 'Invalid or missing token' });
    }

    req.user = payload;
    return next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
};
