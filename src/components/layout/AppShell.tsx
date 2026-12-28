"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  CalendarDays,
  Dumbbell,
  Home,
  Plus,
  Ruler,
  Salad,
  ScanLine,
  Settings,
  ChartNoAxesCombined,
  Database,
  LogOut,
} from "lucide-react";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { ReminderHost } from "@/components/reminders/ReminderHost";

const NAV = [
  { href: "/dashboard", label: "الرئيسية", icon: Home },
  { href: "/nutrition", label: "التغذية", icon: Salad },
  { href: "/workouts", label: "التمارين", icon: Dumbbell },
  { href: "/body", label: "القياسات", icon: Ruler },
  { href: "/inbody", label: "InBody", icon: ScanLine },
  { href: "/analytics", label: "التحليلات", icon: ChartNoAxesCombined },
  { href: "/calendar", label: "التقويم", icon: CalendarDays },
  { href: "/settings", label: "الإعدادات", icon: Settings },
  { href: "/data", label: "البيانات", icon: Database },
];

const MOBILE = [
  { href: "/dashboard", label: "الرئيسية", icon: Home },
  { href: "/nutrition", label: "التغذية", icon: Salad },
  { href: "/workouts", label: "التمارين", icon: Dumbbell },
  { href: "/analytics", label: "النشاط", icon: Activity },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile } = useApp();
  const [quickOpen, setQuickOpen] = useState(false);

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden border-l border-line bg-elev lg:flex lg:flex-col">
        <div className="px-5 py-6">
          <div className="text-sm text-muted">متتبع اللياقة</div>
          <div className="mt-1 text-xl font-bold">{profile?.display_name || "حسابي"}</div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium ${
                  active ? "bg-teal text-white" : "text-ink hover:bg-teal-soft"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button className="m-4 flex items-center gap-2 rounded-2xl px-3 py-2 text-sm text-muted" onClick={signOut}>
          <LogOut size={16} />
          تسجيل الخروج
        </button>
      </aside>

      <div className="flex min-h-screen flex-col pb-32 lg:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
          <div>
            <div className="text-xs text-muted">مرحباً</div>
            <div className="font-bold">{profile?.display_name || "حسابي"}</div>
          </div>
          <button className="btn btn-ghost px-3 py-1 text-sm" onClick={signOut}>
            خروج
          </button>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-nav px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden">
        <div className="relative mx-auto grid max-w-lg grid-cols-5 items-end">
          {MOBILE.slice(0, 2).map((item) => (
            <MobileLink key={item.href} {...item} active={pathname.startsWith(item.href)} />
          ))}
          <div className="flex justify-center">
            <button
              className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full bg-lime text-[#1c2a10] shadow-lg"
              onClick={() => setQuickOpen(true)}
              aria-label="إضافة سريعة"
            >
              <Plus size={28} />
            </button>
          </div>
          {MOBILE.slice(2).map((item) => (
            <MobileLink key={item.href} {...item} active={pathname.startsWith(item.href)} />
          ))}
        </div>
      </nav>

      {quickOpen ? (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setQuickOpen(false)}>
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-elev p-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 text-center font-bold">إضافة سريعة</div>
            <div className="grid grid-cols-2 gap-2">
              <Quick href="/nutrition?add=1" label="وجبة أو طعام" onClick={() => setQuickOpen(false)} />
              <Quick href="/body?add=1" label="قياس جسم" onClick={() => setQuickOpen(false)} />
              <Quick href="/workouts" label="تمرين اليوم" onClick={() => setQuickOpen(false)} />
              <Quick href="/inbody?add=1" label="تقرير InBody" onClick={() => setQuickOpen(false)} />
            </div>
          </div>
        </div>
      ) : null}

      <ReminderHost />
    </div>
  );
}

function MobileLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return (
    <Link href={href} className={`flex flex-col items-center gap-1 py-1 text-[11px] ${active ? "text-teal" : "text-muted"}`}>
      <Icon size={20} />
      {label}
    </Link>
  );
}

function Quick({ href, label, onClick }: { href: string; label: string; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="rounded-2xl bg-teal-soft px-3 py-4 text-center text-sm font-semibold text-teal-deep">
      {label}
    </Link>
  );
}
