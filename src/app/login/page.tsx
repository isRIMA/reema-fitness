"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/errors";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const supabase = createClient();
      const { error: signError } = await supabase.auth.signInWithPassword({ email, password });
      if (signError) throw signError;
      router.replace(params.get("next") || "/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err, "تعذر تسجيل الدخول"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={onSubmit} className="card w-full max-w-md p-6">
        <h1 className="text-2xl font-bold">تسجيل الدخول</h1>
        <p className="mt-1 text-sm text-muted">ادخل إلى متتبع اللياقة والتغذية</p>
        <label className="mt-5 block text-sm font-medium">البريد الإلكتروني
          <input className="field mt-1" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="mt-3 block text-sm font-medium">كلمة المرور
          <input className="field mt-1" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
        <button className="btn btn-primary mt-5 w-full" disabled={loading}>
          {loading ? "جارٍ الدخول..." : "دخول"}
        </button>
        <p className="mt-4 text-center text-sm text-muted">
          ليس لديك حساب؟{" "}
          <Link href="/signup" className="font-semibold text-teal">
            إنشاء حساب
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
