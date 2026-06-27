import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import TenantService from "../tenant/tenant.service.js";
import UserModel from "../user/user.model.js";
import type {
  AuthLoginInput,
  AuthRegisterInput,
  AuthResponse,
  TokenPayload,
} from "./auth.types.js";
import { Role } from "./auth.types.js";
import { env } from "../../config/env.js";
import {
  deleteRefreshToken,
  getRefreshToken,
  setRefreshToken,
} from "../../config/redis.js";
import { ApiError } from "../../utils/ApiError.js";

class AuthService {
  public async register(input: AuthRegisterInput): Promise<AuthResponse> {
    const tenantSlug =
      input.tenantSlug || input.tenantName.toLowerCase().replace(/\s+/g, "-");
    const tenant = await TenantService.createTenant(
      input.tenantName,
      tenantSlug,
    );

    const existingUser = await UserModel.findOne({
      email: input.email,
      tenantId: tenant._id,
    }).exec();
    if (existingUser) {
      throw new ApiError(400, "Email already in use");
    }

    const verificationToken = crypto.randomBytes(20).toString("hex");
    const verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    const user = await UserModel.create({
      tenantId: tenant._id,
      name: input.name,
      email: input.email,
      password: input.password,
      role: Role.COMPANY_ADMIN,
      isVerified: false,
      verificationToken,
      verificationTokenExpires,
    });

    // enqueue verification email
    try {
      const { enqueueEmail } = await import("../../utils/emailQueue.js");
      await enqueueEmail({
        type: "verifyEmail",
        to: user.email,
        name: user.name,
        token: verificationToken,
        expiresAt: verificationTokenExpires.toISOString(),
      });
    } catch (err) {
      // log but do not block registration
      // eslint-disable-next-line no-console
      console.error("Failed to enqueue verification email", err);
    }

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId.toString(),
    };
  }

  public async login(input: AuthLoginInput): Promise<{
    user: AuthResponse;
    accessToken: string;
    refreshToken: string;
  }> {
    const user = await UserModel.findOne({ email: input.email })
      .select("+password")
      .exec();

    if (!user) {
      throw new ApiError(401, "Invalid credentials");
    }

    if (user.isVerified === false) {
      throw new ApiError(401, "Email not verified");
    }

    const passwordMatches = await bcrypt.compare(input.password, user.password);
    if (!passwordMatches) {
      throw new ApiError(401, "Invalid credentials");
    }

    const payload: TokenPayload = {
      id: user._id.toString(),
      role: user.role,
      tenantId: user.tenantId.toString(),
    };

    const accessToken = this.createAccessToken(payload);
    const refreshToken = this.createRefreshToken(payload);
    await setRefreshToken(user._id.toString(), refreshToken);

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId.toString(),
      },
      accessToken,
      refreshToken,
    };
  }

  public createAccessToken(payload: TokenPayload): string {
    return jwt.sign(payload, env.ACCESS_TOKEN_SECRET, {
      expiresIn: env.ACCESS_TOKEN_EXPIRES_IN,
    } as SignOptions);
  }

  public createRefreshToken(payload: TokenPayload): string {
    return jwt.sign(payload, env.REFRESH_TOKEN_SECRET, {
      expiresIn: env.REFRESH_TOKEN_EXPIRES_IN,
    } as SignOptions);
  }

  public async refresh(
    token: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    let payload: TokenPayload;

    try {
      payload = jwt.verify(token, env.REFRESH_TOKEN_SECRET) as TokenPayload;
    } catch (error: unknown) {
      throw new ApiError(401, "Invalid refresh token");
    }

    const storedToken = await getRefreshToken(payload.id);
    if (storedToken !== token) {
      throw new ApiError(401, "Refresh token invalidated");
    }

    const accessToken = this.createAccessToken(payload);
    const refreshToken = this.createRefreshToken(payload);
    await setRefreshToken(payload.id, refreshToken);

    return { accessToken, refreshToken };
  }

  public async logout(userId: string): Promise<void> {
    await deleteRefreshToken(userId);
  }
}

export default new AuthService();
