import jwt from "jsonwebtoken";

// The client and API share one origin, so SameSite=Lax works everywhere.
// Set COOKIE_SECURE=true once the site is served over HTTPS (Secure cookies
// are never sent over plain http). For a client on a different site, set
// CROSS_SITE_COOKIES=true (needs HTTPS; uses SameSite=None + Secure).
export const authCookieOptions = () => {
  const crossSite = process.env.CROSS_SITE_COOKIES === "true";
  return {
    httpOnly: true,
    secure: crossSite || process.env.COOKIE_SECURE === "true",
    sameSite: crossSite ? "none" : "lax",
  };
};

const createJWT = (res, userId) => {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });

  res.cookie("token", token, {
    ...authCookieOptions(),
    maxAge: 1 * 24 * 60 * 60 * 1000, // 1 days
  });
};

export default createJWT;
