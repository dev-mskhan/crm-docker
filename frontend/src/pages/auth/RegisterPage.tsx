import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useRegisterMutation } from "../../services/authApi";

const registerSchema = z.object({
  name: z.string().min(2, "Enter your name."),
  email: z.string().email("Enter a valid email."),
  password: z.string().min(8, "Use at least 8 characters."),
  tenantName: z.string().min(3, "Use at least 3 characters."),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const [register, { isLoading, error }] = useRegisterMutation();
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const {
    register: formRegister,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    const result = await register(values)
      .unwrap()
      .catch(() => null);
    if (result?.data?.email) {
      setSubmittedEmail(result.data.email);
    } else if (result) {
      // Registration succeeded — redirect to verify email
      setSubmittedEmail(values.email);
    }
  };

  if (submittedEmail) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-8 shadow-2xl shadow-slate-950/30">
          <h2 className="text-2xl font-semibold">Check your email</h2>
          <p className="mt-4 text-slate-400">
            A verification link has been sent to{" "}
            <strong className="text-slate-200">{submittedEmail}</strong>. Please
            follow the instructions in that email to activate your account.
          </p>
          <div className="mt-6">
            <button
              onClick={() => navigate("/verify-email")}
              className="rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-200"
            >
              Enter verification code
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/95 p-8 shadow-2xl shadow-slate-950/30">
        <h1 className="text-3xl font-semibold">Create your account</h1>
        <p className="mt-2 text-slate-400">
          Start managing customers, tasks, and teams in one place.
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit(onSubmit)}>
          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Company / Organisation name
            </span>
            <input
              type="text"
              {...formRegister("tenantName")}
              placeholder="Acme Corp"
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
            />
            {errors.tenantName && (
              <p className="mt-2 text-sm text-rose-400">
                {errors.tenantName.message}
              </p>
            )}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">
              Your full name
            </span>
            <input
              type="text"
              {...formRegister("name")}
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
            />
            {errors.name && (
              <p className="mt-2 text-sm text-rose-400">
                {errors.name.message}
              </p>
            )}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Email</span>
            <input
              type="email"
              {...formRegister("email")}
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
            />
            {errors.email && (
              <p className="mt-2 text-sm text-rose-400">
                {errors.email.message}
              </p>
            )}
          </label>

          <label className="block">
            <span className="text-sm font-medium text-slate-300">Password</span>
            <input
              type="password"
              {...formRegister("password")}
              className="mt-2 w-full rounded-2xl border border-slate-700 bg-slate-950 px-4 py-3 text-slate-100 outline-none transition focus:border-slate-500"
            />
            {errors.password && (
              <p className="mt-2 text-sm text-rose-400">
                {errors.password.message}
              </p>
            )}
          </label>

          {error && (
            <div className="rounded-2xl bg-rose-950/70 px-4 py-3 text-sm text-rose-300">
              {(error as any)?.data?.message ??
                "Registration failed. Please try again."}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full rounded-2xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoading ? "Creating account…" : "Create account"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <button
            onClick={() => navigate("/login")}
            className="font-semibold text-slate-100 hover:text-white"
          >
            Sign in
          </button>
        </div>
      </div>
    </div>
  );
}
