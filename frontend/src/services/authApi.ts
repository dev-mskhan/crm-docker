import { baseApi } from "./baseApi";
import type { AuthUser, LoginInput, RegisterInput } from "../types/auth.types.ts";

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<{ success: boolean; message: string; data: AuthUser }, LoginInput>({
      query: (credentials) => ({ url: "/auth/login", method: "POST", body: credentials }),
      invalidatesTags: ["User"],
    }),
    // register now returns a lightweight response (id, email) — do not auto-login
    register: build.mutation<any, RegisterInput>({
      query: (payload) => ({ url: "/auth/register", method: "POST", body: payload }),
      invalidatesTags: ["User"],
    }),
    verifyEmail: build.mutation<any, { email: string; token: string }>({
      query: (payload) => ({ url: "/auth/verify-email", method: "POST", body: payload }),
      invalidatesTags: ["User"],
    }),
    logout: build.mutation<void, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
      invalidatesTags: ["User"],
    }),
    refresh: build.mutation<{ success: boolean; message: string; data: AuthUser }, void>({
      query: () => ({ url: "/auth/refresh", method: "POST" }),
      invalidatesTags: ["User"],
    }),
    me: build.query<{ success: boolean; message: string; data: AuthUser }, void>({
      query: () => "/auth/me",
      providesTags: ["User"],
    }),
  }),
});

export const { useLoginMutation, useRegisterMutation, useVerifyEmailMutation, useLogoutMutation, useRefreshMutation, useMeQuery } = authApi;
