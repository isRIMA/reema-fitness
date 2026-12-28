"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { currentUserId } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExerciseThumb } from "@/components/workouts/ExerciseThumb";
import type { Exercise } from "@/lib/types";

export default function ExercisesPage() {
  const { profile, toast } = useApp();
  const [items, setItems] = useState<Exercise[]>([]);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [name, setName] = useState("");
  const [muscle, setMuscle] = useState("");
  const [url, setUrl] = useState("");
  const [instructions, setInstructions] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [query, setQuery] = useState("");

  async function load() {
    const supabase = createClient();
    const { data, error } = await supabase.from("exercises").select("*").order("name");
    if (error) toast(error.message, "err");
    else setItems((data ?? []) as Exercise[]);
  }

  useEffect(() => {
    if (!profile) return;
    let active = true;
    async function loadExercises() {
      await load();
      if (!active) return;
    }
    void loadExercises();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  function startEdit(item: Exercise) {
    setEditing(item);
    setName(item.name);
    setMuscle(item.target_muscle ?? "");
    setUrl(item.media_url ?? "");
    setInstructions(item.instructions ?? "");
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    try {
      const supabase = createClient();
      const userId = await currentUserId(supabase);
      let mediaPath = editing?.media_path ?? null;
      if (file) {
        const ext = file.name.split(".").pop() || "bin";
        mediaPath = `${userId}/${crypto.randomUUID()}.${ext}`;
        const upload = await supabase.storage.from("exercise-media").upload(mediaPath, file, { contentType: file.type });
        if (upload.error) throw upload.error;
      }
      const payload = {
        user_id: userId,
        name,
        target_muscle: muscle || null,
        media_url: url || null,
        media_path: mediaPath,
        image_credit: file || (url && url !== (editing?.media_url ?? "")) ? "صورة خاصة" : editing?.image_credit ?? null,
        instructions: instructions || null,
      };
      const result = editing
        ? await supabase.from("exercises").update(payload).eq("id", editing.id)
        : await supabase.from("exercises").insert(payload);
      if (result.error) throw result.error;
      toast(editing ? "تم التعديل" : "أُضيف التمرين");
      setEditing(null);
      setName("");
      setMuscle("");
      setUrl("");
      setInstructions("");
      setFile(null);
      void load();
    } catch (err) {
      toast(errorMessage(err, "تعذر الحفظ"), "err");
    }
  }

  async function remove(item: Exercise) {
    if (!confirm("حذف التمرين؟ لن يُحذف إذا كان مستخدماً في خطة.")) return;
    const supabase = createClient();
    if (item.media_path) await supabase.storage.from("exercise-media").remove([item.media_path]);
    const { error } = await supabase.from("exercises").delete().eq("id", item.id);
    if (error) toast(error.message, "err");
    else void load();
  }

  async function openMedia(path: string) {
    const supabase = createClient();
    const { data, error } = await supabase.storage.from("exercise-media").createSignedUrl(path, 600);
    if (error || !data) toast(error?.message || "تعذر فتح الملف", "err");
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-4">
      <Link href="/workouts" className="text-sm font-semibold text-teal">العودة للتمارين</Link>
      <h1 className="text-2xl font-bold">مكتبة التمارين</h1>
      <form onSubmit={save} className="card grid gap-2 p-4 sm:grid-cols-2">
        <input className="field" placeholder="اسم التمرين" required value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" placeholder="العضلة المستهدفة" value={muscle} onChange={(e) => setMuscle(e.target.value)} />
        <input className="field" placeholder="رابط صورة أو فيديو" value={url} onChange={(e) => setUrl(e.target.value)} />
        <input className="field" type="file" accept="image/jpeg,image/png,image/webp,video/mp4" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <p className="text-sm text-muted sm:col-span-2">يمكنك استبدال صورة التمرين برفع ملف أو وضع رابط. الصورة الجديدة تظهر بجانب اسم التمرين أثناء الحصة.</p>
        <textarea className="field sm:col-span-2" placeholder="التعليمات" value={instructions} onChange={(e) => setInstructions(e.target.value)} />
        <button className="btn btn-primary sm:col-span-2">{editing ? "حفظ التعديل" : "إضافة"}</button>
      </form>
      <input className="field" placeholder="بحث" value={query} onChange={(e) => setQuery(e.target.value)} />
      {items.length === 0 ? <EmptyState title="لا توجد تمارين بعد" /> : (
        <div className="space-y-2">
          {items.filter((item) => item.name.includes(query)).map((item) => (
            <article key={item.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-start gap-3">
                <ExerciseThumb name={item.name} mediaUrl={item.media_url} mediaPath={item.media_path} />
                <div>
                  <div className="font-bold">{item.name}</div>
                  <div className="text-sm text-muted">{item.target_muscle || "بدون عضلة محددة"}</div>
                  {item.image_credit ? <p className="mt-1 text-xs text-muted">{item.image_credit}</p> : null}
                  {item.instructions ? <p className="mt-1 text-sm">{item.instructions}</p> : null}
                </div>
              </div>
              <div className="flex gap-2">
                {item.media_url ? <a className="btn btn-ghost" href={item.media_url} target="_blank" rel="noreferrer">الرابط</a> : null}
                {item.media_path ? <button className="btn btn-ghost" onClick={() => void openMedia(item.media_path!)}>الملف</button> : null}
                <button className="btn btn-ghost" onClick={() => startEdit(item)}>تعديل</button>
                <button className="btn btn-danger" onClick={() => void remove(item)}>حذف</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
