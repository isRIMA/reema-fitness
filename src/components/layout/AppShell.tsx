"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  LayoutGrid,
  Flame,
  Footprints,
  Scale,
  Utensils,
} from "lucide-react";
import { useState } from "react";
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
  { href: "/analytics", label: "النشاط", icon: Activity },
  { href: "/workouts", label: "التمارين", icon: Dumbbell },
];

const MORE = [
  { href: "/body", label: "القياسات", icon: Ruler },
  { href: "/inbody", label: "InBody", icon: ScanLine },
  { href: "/calendar", label: "التقويم", icon: CalendarDays },
  { href: "/settings", label: "الإعدادات", icon: Settings },
  { href: "/data", label: "البيانات", icon: Database },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile } = useApp();
  const [quickOpen, setQuickOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = MORE.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="hidden bg-elev lg:flex lg:flex-col">
        <div className="px-5 py-6">
          <div className="text-sm text-muted">متتبع اللياقة</div>
          <div className="mt-1 text-xl font-extrabold">{profile?.display_name || "ريما"}</div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold ${
                  active ? "bg-lime text-[#1e2a32]" : "text-ink hover:bg-teal-soft"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-h-screen flex-col pb-[calc(9.5rem+env(safe-area-inset-bottom))] lg:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between bg-bg/95 px-4 py-3 backdrop-blur lg:hidden">
          <div>
            <div className="text-xs text-muted">متتبع اللياقة</div>
            <div className="font-extrabold">{profile?.display_name || "ريما"}</div>
          </div>
          <button
            type="button"
            className={`inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-bold ${moreActive || moreOpen ? "bg-lime text-[#1e2a32]" : "bg-card text-ink"}`}
            onClick={() => setMoreOpen(true)}
          >
            <LayoutGrid size={14} />
            باقي الصفحات
          </button>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-4 sm:px-6">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 rounded-t-[28px] bg-white px-3 pb-[max(0.55rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_16px_rgba(30,42,50,0.10)] dark:bg-[#172228] lg:hidden">
        <div className="relative mx-auto grid max-w-lg grid-cols-5 items-end">
          {MOBILE.slice(0, 2).map((item) => (
            <MobileLink key={item.href} {...item} active={pathname === item.href || pathname.startsWith(`${item.href}/`)} />
          ))}
          <div className="flex justify-center">
            <button
              className="-mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-lime text-[#1e2a32] shadow-lg"
              onClick={() => setQuickOpen(true)}
              aria-label="إضافة سريعة"
            >
              <Plus size={30} />
            </button>
          </div>
          <MobileLink href="/workouts" label="التمارين" icon={Dumbbell} active={pathname.startsWith("/workouts")} />
          <MobileLink href="/nutrition" label="السعرات" icon={Flame} active={pathname.startsWith("/nutrition")} />
        </div>
      </nav>

      {quickOpen ? (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setQuickOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-[32px] bg-elev p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 text-center font-extrabold">إضافة سريعة</div>
            <div className="grid grid-cols-5 gap-1 pb-2">
              <QuickIcon href="/nutrition?add=1" label="أكل" tone="teal" onClick={() => setQuickOpen(false)}><Utensils size={24} /></QuickIcon>
              <QuickIcon href="/workouts?choose=1" label="تمرين" tone="lime" onClick={() => setQuickOpen(false)}><Dumbbell size={24} /></QuickIcon>
              <QuickIcon href="/dashboard?steps=1" label="خطوات" tone="amber" onClick={() => setQuickOpen(false)}><Footprints size={24} /></QuickIcon>
              <QuickIcon href="/body" label="وزن/قياس" tone="amber" onClick={() => setQuickOpen(false)}><Scale size={24} /></QuickIcon>
              <QuickIcon href="/inbody?add=1" label="InBody" tone="teal" onClick={() => setQuickOpen(false)}><ScanLine size={24} /></QuickIcon>
            </div>
          </div>
        </div>
      ) : null}

      {moreOpen ? (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-[32px] bg-elev p-4" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 text-center font-extrabold">كل الصفحات</div>
            <div className="grid grid-cols-2 gap-2">
              {NAV.map((item) => (
                <Quick key={item.href} href={item.href} label={item.label} onClick={() => setMoreOpen(false)} />
              ))}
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
    <Link href={href} className={`flex flex-col items-center gap-1 py-1 text-[11px] font-bold ${active ? "text-lime-deep" : "text-muted"}`}>
      <Icon size={20} />
      {label}
    </Link>
  );
}

function Quick({ href, label, onClick }: { href: string; label: string; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="rounded-[22px] bg-card px-3 py-4 text-center text-sm font-bold text-ink">
      {label}
    </Link>
  );
}

function QuickIcon({
  href,
  label,
  tone,
  onClick,
  children,
}: {
  href: string;
  label: string;
  tone: "teal" | "lime" | "amber";
  onClick: () => void;
  children: React.ReactNode;
}) {
  const circle = tone === "lime" ? "bg-lime text-[#1e2a32]" : tone === "amber" ? "bg-amber text-white" : "bg-teal text-white";
  return (
    <Link href={href} onClick={onClick} aria-label={label} className="flex flex-col items-center gap-1">
      <span className={`flex h-14 w-14 items-center justify-center rounded-full ${circle}`}>{children}</span>
      <span className="text-[11px] font-bold text-muted">{label}</span>
    </Link>
  );
}
