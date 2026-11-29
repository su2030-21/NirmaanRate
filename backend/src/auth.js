const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { one } = require("./db");
const { ApiError, forbidden } = require("./http");

// Only an explicit development/test is dev; an unset NODE_ENV is treated as production (fail closed).
const DEV = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
const SECRET = process.env.JWT_SECRET || (DEV ? "dev-only-secret-not-for-production" : null);
// Fail closed: a production start without a strong secret is a bug, not a default (plan finding 14).
if (!SECRET || (!DEV && SECRET.length < 32)) throw new Error("JWT_SECRET (32+ chars) is required outside development/test");

const COOKIE = "nr_session";
const MAX_AGE = 7 * 24 * 3600 * 1000;
const cookieOpts = { httpOnly: true, sameSite: "lax", secure: !DEV, path: "/", maxAge: MAX_AGE };

// Compared against when the email is unknown, so login timing doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const hashPassword = (pw) => bcrypt.hash(pw, 10);
const checkPassword = (pw, hash) => bcrypt.compare(pw, hash ?? DUMMY_HASH);

function setSession(res, userId, sessionVersion = 0) {
  res.cookie(COOKIE, jwt.sign({ sub: String(userId), sv: sessionVersion }, SECRET, { algorithm: "HS256", expiresIn: "7d" }), cookieOpts);
}
function clearSession(res) {
  res.clearCookie(COOKIE, { ...cookieOpts, maxAge: undefined });
}

const SESSION_SQL = `
  SELECT u.id, u.name, u.email, u.role, u.city_id AS "cityId", u.phone, u.created_at AS "createdAt",
         u.blocked_at AS "blockedAt", u.blocked_by AS "blockedBy", s.id AS "supplierId",
         (u.email_verified_at IS NOT NULL) AS "emailVerified", u.session_version AS "sessionVersion"
  FROM users u LEFT JOIN suppliers s ON s.user_id = u.id
  WHERE u.id = $1 AND u.blocked_at IS NULL`;

/** Attaches req.user from the cookie; a blocked or deleted user is treated as signed out. */
async function loadUser(req, _res, next) {
  req.user = null;
  const token = req.cookies?.[COOKIE];
  if (token) {
    try {
      const { sub, sv = 0 } = jwt.verify(token, SECRET, { algorithms: ["HS256"] });
      const u = await one(SESSION_SQL, [Number(sub)]);
      req.user = u && u.sessionVersion === sv ? u : null; // a "log out everywhere" or password reset ends older logins
    } catch { /* expired or tampered token: stay signed out */ }
  }
  next();
}

const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(new ApiError(401, "auth", "Sign in to continue."));
  if (roles.length && !roles.includes(req.user.role)) return next(forbidden());
  next();
};

module.exports = { hashPassword, checkPassword, setSession, clearSession, loadUser, requireRole, SESSION_SQL, DEV };
