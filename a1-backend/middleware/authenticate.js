import jwt from "jsonwebtoken";

const secretKey =
  process.env.JWT_SECRET ||
  "A12_DEFAULT_JWT_SECRET_KEY_FOR_LOGIN_AUTHENTICATION_SYSTEM_2024";

export default function authenticateToken(req, res, next) {
  try {
    const authHeader =
      req.headers["authorization"] || req.headers["Authorization"];
    if (!authHeader) {
      return res.status(401).json({ error: "missing_auth" });
    }
    const parts = authHeader.split(" ");
    const token = parts.length === 2 ? parts[1] : parts[0];
    if (!token) {
      return res.status(401).json({ error: "missing_token" });
    }
    jwt.verify(token, secretKey, (err, user) => {
      if (err) {
        return res.status(401).json({ error: "invalid_token" });
      }
      req.user = user || {};
      return next();
    });
  } catch (e) {
    return res.status(401).json({ error: "auth_error" });
  }
}
