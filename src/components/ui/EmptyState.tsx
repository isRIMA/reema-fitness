export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-[24px] bg-card px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {hint ? <p className="mt-1 text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
