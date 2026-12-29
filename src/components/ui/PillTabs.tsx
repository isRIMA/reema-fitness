"use client";

export function PillTabs<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (next: T) => void;
  items: { id: T; label: string }[];
}) {
  return (
    <div className="pill-tabs">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="pill-tab"
          data-active={item.id === value ? "true" : "false"}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
