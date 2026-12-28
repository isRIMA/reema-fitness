"use client";

import { useEffect, useState } from "react";
import { Dumbbell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ExerciseThumb({
  name,
  mediaUrl,
  mediaPath,
  size = 64,
}: {
  name: string;
  mediaUrl?: string | null;
  mediaPath?: string | null;
  size?: number;
}) {
  const [src, setSrc] = useState<string | null>(mediaUrl ?? null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    async function resolve() {
      if (mediaPath) {
        const supabase = createClient();
        const { data } = await supabase.storage.from("exercise-media").createSignedUrl(mediaPath, 600);
        if (active && data?.signedUrl) {
          setSrc(data.signedUrl);
          setFailed(false);
          return;
        }
      }
      if (active) {
        setSrc(mediaUrl ?? null);
        setFailed(false);
      }
    }
    void resolve();
    return () => {
      active = false;
    };
  }, [mediaPath, mediaUrl]);

  const showImage = Boolean(src) && !failed;

  return (
    <>
      <button
        type="button"
        className="relative shrink-0 overflow-hidden rounded-2xl bg-teal-soft"
        style={{ width: size, height: size }}
        aria-label={`تكبير صورة ${name}`}
        onClick={() => setOpen(true)}
      >
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src ?? ""}
            alt=""
            className="h-full w-full object-cover"
            onError={() => setFailed(true)}
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-teal-deep">
            <Dumbbell size={Math.round(size * 0.42)} />
          </span>
        )}
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <button className="absolute inset-0" aria-label="إغلاق الصورة" onClick={() => setOpen(false)} />
          <div className="relative z-10 w-full max-w-lg rounded-[28px] bg-elev p-3">
            {showImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src ?? ""} alt={name} className="max-h-[75vh] w-full rounded-2xl object-contain" />
            ) : (
              <div className="flex h-48 items-center justify-center text-teal-deep">
                <Dumbbell size={48} />
              </div>
            )}
            <p className="mt-2 text-center text-sm font-semibold">{name}</p>
            <button className="btn btn-ghost mt-3 w-full" type="button" onClick={() => setOpen(false)}>إغلاق</button>
          </div>
        </div>
      ) : null}
    </>
  );
}
