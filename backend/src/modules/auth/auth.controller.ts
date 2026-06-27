import type { RequestHandler } from "express";
import AuthService from "./auth.service.js";
import { loginSchema, registerSchema } from "./auth.validation.js";
import { ApiResponse } from "../../utils/ApiResponse.js";
import { setAuthCookies, clearAuthCookies } from "../../utils/cookies.js";
import { ApiError } from "../../utils/ApiError.js";
import { setRefreshToken } from "../../config/redis.js";

export const register: RequestHandler = async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const user = await AuthService.register(input);

    res.status(201).json(
      new ApiResponse("Registration successful. Please verify your email.", {
        id: user.id,
        email: user.email,
      }),
    );
  } catch (error: unknown) {
    next(error);
  }
};

export const login: RequestHandler = async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const { user, accessToken, refreshToken } = await AuthService.login(input);

    setAuthCookies(res, accessToken, refreshToken);
    res.json(new ApiResponse("Login successful", user));
  } catch (error: unknown) {
    next(error);
  }
};

export const refresh: RequestHandler = async (req, res, next) => {
  try {
    const refreshToken = req.signedCookies?.["refresh_token"];
    if (!refreshToken || typeof refreshToken !== "string") {
      throw new ApiError(401, "Refresh token required");
    }

    const tokens = await AuthService.refresh(refreshToken);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

    res.json(new ApiResponse("Token refreshed", { refreshed: true }));
  } catch (error: unknown) {
    next(error);
  }
};

export const logout: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    await AuthService.logout(req.user.id);
    clearAuthCookies(res);

    res.json(new ApiResponse("Logged out successfully", { loggedOut: true }));
  } catch (error: unknown) {
    next(error);
  }
};

export const me: RequestHandler = async (req, res, next) => {
  try {
    if (!req.user) {
      throw new ApiError(401, "Authentication required");
    }

    res.json(new ApiResponse("Current user", req.user));
  } catch (error: unknown) {
    next(error);
  }
};

export const verifyEmail: RequestHandler = async (req, res, next) => {
  try {
    const { email, token } = req.body as { email?: string; token?: string };
    if (!email || !token) throw new ApiError(400, "Email and token required");

    const user = await (await import("../user/user.model.js")).default
      .findOne({ email })
      .select("+verificationToken +verificationTokenExpires");

    if (!user) throw new ApiError(400, "Invalid token or email");

    if (!user.verificationToken || user.verificationToken !== token) {
      throw new ApiError(400, "Invalid verification token");
    }

    if (
      !user.verificationTokenExpires ||
      user.verificationTokenExpires < new Date()
    ) {
      throw new ApiError(400, "Verification token expired");
    }

    user.isVerified = true;
    user.verificationToken = null;
    user.verificationTokenExpires = null;
    await user.save();

    const payload = {
      id: user._id.toString(),
      role: user.role,
      tenantId: user.tenantId.toString(),
    };
    const accessToken = AuthService.createAccessToken(payload);
    const refreshToken = AuthService.createRefreshToken(payload);
    await setRefreshToken(user._id.toString(), refreshToken);
    setAuthCookies(res, accessToken, refreshToken);

    res.json(new ApiResponse("Email verified", { verified: true }));
  } catch (error: unknown) {
    next(error);
  }
};
