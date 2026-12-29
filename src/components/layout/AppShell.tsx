"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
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
  ClipboardList,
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

const MORE = [
  { href: "/analytics", label: "النشاط", icon: ChartNoAxesCombined },
  { href: "/body", label: "القياسات", icon: Ruler },
  { href: "/inbody", label: "InBody", icon: ScanLine },
  { href: "/calendar", label: "التقويم", icon: CalendarDays },
  { href: "/settings", label: "الإعدادات", icon: Settings },
  { href: "/workouts/plans", label: "الخطط", icon: ClipboardList },
  { href: "/workouts/exercises", label: "المكتبة", icon: BookOpen },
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

      <div className={`flex min-h-screen flex-col pt-[env(safe-area-inset-top)] lg:pb-0 lg:pt-0 ${pathname === "/dashboard" ? "pb-[calc(5.1rem+env(safe-area-inset-bottom))]" : "pb-[calc(9.5rem+env(safe-area-inset-bottom))]"}`}>
        <main className={`mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 ${pathname === "/dashboard" ? "py-2" : "py-4"}`}>{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 rounded-t-[28px] bg-white px-3 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-6px_16px_rgba(30,42,50,0.10)] lg:hidden" style={{ backgroundColor: "#ffffff", color: "#1e2a32" }}>
        <div className="relative mx-auto grid max-w-lg grid-cols-5 items-end">
          <MobileLink href="/dashboard" label="الرئيسية" icon={Home} active={pathname === "/dashboard" || pathname.startsWith("/dashboard/")} />
          <div className="relative">
            {moreOpen ? (
              <div className="absolute bottom-[calc(100%+0.7rem)] z-50 flex flex-col-reverse items-center gap-2">
                {MORE.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className="flex flex-col items-center gap-0.5"
                    >
                      <span className={`flex h-11 w-11 items-center justify-center rounded-full shadow ${active ? "bg-lime text-[#1e2a32]" : "bg-white text-[#1e2a32]"}`}>
                        <Icon size={18} />
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1e2a32] shadow">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            ) : null}
            <MobileTab
              label="الصفحات"
              icon={LayoutGrid}
              active={moreActive || moreOpen}
              ariaLabel="باقي الصفحات"
              expanded={moreOpen}
              onClick={() => setMoreOpen((open) => !open)}
            />
          </div>
          <div className="flex justify-center">
            <button
              className="-mt-8 flex h-16 w-16 items-center justify-center rounded-full bg-lime text-[#1e2a32] shadow-lg"
              onClick={() => setQuickOpen(true)}
              aria-label="إضافة سريعة"
            >
              <Plus size={30} />
            </button>
          </div>
          <MobileLink
            href="/workouts"
            label="التمارين"
            icon={Dumbbell}
            active={pathname.startsWith("/workouts") && !pathname.startsWith("/workouts/plans") && !pathname.startsWith("/workouts/exercises")}
          />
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
        <button type="button" className="fixed inset-0 z-20 bg-black/20 lg:hidden" aria-label="إغلاق القائمة" onClick={() => setMoreOpen(false)} />
      ) : null}

      <ReminderHost />
    </div>
  );
}

const MOBILE_TAB_CLASS = "flex w-full flex-col items-center gap-1 py-1 text-[11px] font-bold leading-normal";

function MobileLink({
  href,
  label,
  icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return <MobileTab href={href} label={label} icon={icon} active={active} />;
}

function MobileTab({
  href,
  label,
  icon: Icon,
  active,
  ariaLabel,
  expanded,
  onClick,
}: {
  href?: string;
  label: string;
  icon: typeof Home;
  active: boolean;
  ariaLabel?: string;
  expanded?: boolean;
  onClick?: () => void;
}) {
  const style = { color: active ? "#9bb80f" : "#5c6b73" };
  const content = (
    <>
      <Icon size={20} />
      {label}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={MOBILE_TAB_CLASS} style={style}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={MOBILE_TAB_CLASS}
      style={style}
      aria-label={ariaLabel}
      aria-expanded={expanded}
      onClick={onClick}
    >
      {content}
    </button>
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
