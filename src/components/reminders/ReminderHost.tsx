"use client";

import { useEffect, useRef } from "react";
import { useApp } from "@/components/providers/AppProviders";

export function ReminderHost() {
  const { profile } = useApp();
  const fired = useRef<string>("");

  useEffect(() => {
    if (!profile?.reminder_enabled || !profile.reminder_time) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;

    const tick = () => {
      if (Notification.permission !== "granted") return;
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const target = profile.reminder_time?.slice(0, 5);
      const key = `${now.toISOString().slice(0, 10)}-${target}`;
      if (hhmm !== target || fired.current === key) return;
      fired.current = key;
      const parts = [];
      if (profile.reminder_nutrition) parts.push("سجّل وجبات اليوم");
      if (profile.reminder_workout) parts.push("راجع تمرين اليوم");
      if (profile.reminder_weight) parts.push("سجّل وزنك إن حان موعد القياس");
      new Notification("تذكير اللياقة", {
        body: parts.join(" · ") || "حان وقت متابعة يومك",
      });
    };

    const id = window.setInterval(tick, 20000);
    tick();
    return () => window.clearInterval(id);
  }, [profile]);

  return null;
}
