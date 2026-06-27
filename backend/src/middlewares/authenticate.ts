import type { RequestHandler } from "express";
import { verifyAccessToken, verifyRefreshToken } from "../utils/tokens.js";
import { ApiError } from "../utils/ApiError.js";
import AuthService from "../modules/auth/auth.service.js";
import { setAuthCookies } from "../utils/cookies.js";

// ✅ REQUIRED auth — blocks if no valid token
export const authenticate: RequestHandler = async (req, res, next) => {
  const accessToken = req.signedCookies?.["access_token"];

  // ✅ No access token — try refresh token silently
  if (!accessToken || typeof accessToken !== "string") {
    const refreshToken = req.signedCookies?.["refresh_token"];

    if (!refreshToken || typeof refreshToken !== "string") {
      return next(new ApiError(401, "Authentication required"));
    }

    try {
      const tokens = await AuthService.refresh(refreshToken);
      setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
      const payload = verifyAccessToken(tokens.accessToken);
      req.user = payload;
      return next();
    } catch {
      return next(new ApiError(401, "Session expired, please login again"));
    }
  }

  // ✅ Access token present — verify it
  try {
    const payload = verifyAccessToken(accessToken);
    req.user = payload;
    return next();
  } catch (error: unknown) {
    // ✅ Access token expired — try refresh token
    if (error instanceof Error && error.name === "TokenExpiredError") {
      const refreshToken = req.signedCookies?.["refresh_token"];

      if (!refreshToken || typeof refreshToken !== "string") {
        return next(new ApiError(401, "Token expired"));
      }

      try {
        const tokens = await AuthService.refresh(refreshToken);
        setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
        const payload = verifyAccessToken(tokens.accessToken);
        req.user = payload;
        return next();
      } catch {
        return next(new ApiError(401, "Session expired, please login again"));
      }
    }

    return next(new ApiError(401, "Invalid token"));
  }
};
