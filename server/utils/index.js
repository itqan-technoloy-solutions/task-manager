import jwt from "jsonwebtoken";

// Browsers reject SameSite=None cookies that aren't Secure, and Secure
// cookies need HTTPS. In development (http://localhost:3000 -> :8800,
// which is same-site) use Lax; in production keep None + Secure for the
// cross-site deployed client.
export const authCookieOptions = () => {
  const isDev = process.env.NODE_ENV === "development";
  return {
    httpOnly: true,
    secure: !isDev,
    sameSite: isDev ? "lax" : "none",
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
