"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ownerId } from "@/lib/owner";
import type { Profile, ThemePref } from "@/lib/types";
import { errorMessage } from "@/lib/errors";

type Toast = { id: number; text: string; kind: "ok" | "err" };

type AppContextValue = {
  profile: Profile | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  toast: (text: string, kind?: "ok" | "err") => void;
  theme: ThemePref;
  setThemePref: (theme: ThemePref) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

function applyTheme(theme: ThemePref) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [theme, setTheme] = useState<ThemePref>("system");

  const toast = useCallback((text: string, kind: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, text, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const refreshProfile = useCallback(async () => {
    const supabase = createClient();
    const id = ownerId();
    const { data, error } = await supabase.from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) {
      toast(errorMessage(error, "تعذر تحميل الملف الشخصي"), "err");
    }
    if (!data) {
      const insert = await supabase
        .from("profiles")
        .insert({ id, display_name: "ريما" })
        .select("*")
        .single();
      if (insert.error) {
        toast(errorMessage(insert.error, "تعذر إنشاء الملف الشخصي. شغّلي ملف الترحيل الجديد في Supabase."), "err");
      }
      if (insert.data) {
        setProfile(insert.data as Profile);
        setTheme((insert.data as Profile).theme);
      }
    } else {
      setProfile(data as Profile);
      setTheme((data as Profile).theme);
    }
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      await refreshProfile();
      if (!active) return;
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, [refreshProfile]);

  useEffect(() => {
    applyTheme(theme);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(theme);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  const value = useMemo(
    () => ({
      profile,
      loading,
      refreshProfile,
      toast,
      theme,
      setThemePref: setTheme,
    }),
    [profile, loading, refreshProfile, toast, theme],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3">
        {toasts.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto rounded-full px-4 py-2 text-sm text-white shadow ${
              item.kind === "err" ? "bg-coral" : "bg-teal"
            }`}
          >
            {item.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProviders");
  return ctx;
}
