"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/errors";
import { signupSchema } from "@/lib/validations";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setInfo("");
    const parsed = signupSchema.safeParse({ display_name: name, email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "تحقق من البيانات");
      setLoading(false);
      return;
    }
    try {
      const supabase = createClient();
      const { data, error: signError } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: name } },
      });
      if (signError) throw signError;
      if (data.session) {
        router.replace("/settings");
        router.refresh();
        return;
      }
      setInfo("تم إنشاء الحساب. إذا كان تأكيد البريد مفعّلاً، افتح رسالة التأكيد ثم سجّل الدخول.");
    } catch (err) {
      setError(errorMessage(err, "تعذر إنشاء الحساب"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form onSubmit={onSubmit} className="card w-full max-w-md p-6">
        <h1 className="text-2xl font-bold">إنشاء حساب</h1>
        <p className="mt-1 text-sm text-muted">بياناتك تُحفظ لحسابك فقط</p>
        <label className="mt-5 block text-sm font-medium">الاسم
          <input className="field mt-1" required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="mt-3 block text-sm font-medium">البريد الإلكتروني
          <input className="field mt-1" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="mt-3 block text-sm font-medium">كلمة المرور
          <input className="field mt-1" type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error ? <p className="mt-3 text-sm text-coral">{error}</p> : null}
        {info ? <p className="mt-3 text-sm text-teal">{info}</p> : null}
        <button className="btn btn-primary mt-5 w-full" disabled={loading}>
          {loading ? "جارٍ الإنشاء..." : "إنشاء الحساب"}
        </button>
        <p className="mt-4 text-center text-sm text-muted">
          لديك حساب؟{" "}
          <Link href="/login" className="font-semibold text-teal">
            تسجيل الدخول
          </Link>
        </p>
      </form>
    </div>
  );
}
