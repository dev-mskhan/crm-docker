import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useVerifyEmailMutation } from "../../services/authApi";

const verifySchema = z.object({
  email: z.string().email("Enter a valid email."),
  token: z.string().min(6, "Enter the verification code"),
});

type VerifyFormValues = z.infer<typeof verifySchema>;

export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [verify, { data, isLoading, error }] = useVerifyEmailMutation();

  const {
    register: formRegister,
    handleSubmit,
    formState: { errors },
  } = useForm<VerifyFormValues>({ resolver: zodResolver(verifySchema) });

  const onSubmit = async (values: VerifyFormValues) => {
    await verify(values).unwrap();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-8 shadow-2xl shadow-slate-950/30">
        <h1 className="text-2xl font-semibold">Verify your email</h1>
        <p className="mt-2 text-slate-400">Enter the verification code sent to your email, or follow the link in the email.</p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">Email</span>
            <input type="email" {...formRegister("email")} className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none" />
            {errors.email && <p className="mt-2 text-sm text-rose-400">{errors.email.message}</p>}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Verification code</span>
            <input type="text" {...formRegister("token")} className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none" />
            {errors.token && <p className="mt-2 text-sm text-rose-400">{errors.token.message}</p>}
          </label>

          {error && <div className="rounded-2xl bg-rose-950/70 px-4 py-3 text-sm text-rose-300">{(error as any)?.data?.message ?? "Verification failed"}</div>}

          <button type="submit" disabled={isLoading} className="w-full rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950">{isLoading ? "Verifying…" : "Verify"}</button>
        </form>
      </div>
    </div>
  );
}
