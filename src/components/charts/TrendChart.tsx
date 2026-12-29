"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
} from "recharts";

export function TrendChart({
  data,
  xKey,
  yKey,
  color = "var(--teal)",
  kind = "line",
}: {
  data: Record<string, string | number | null>[];
  xKey: string;
  yKey: string;
  color?: string;
  kind?: "line" | "bar";
}) {
  if (!data.length) {
    return <p className="py-8 text-center text-sm text-muted">لا توجد بيانات كافية للرسم بعد.</p>;
  }

  return (
    <div className="chart-ltr h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {kind === "bar" ? (
          <BarChart data={data}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
            <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey={yKey} fill={color} radius={[12, 12, 4, 4]} />
          </BarChart>
        ) : (
          <LineChart data={data}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
            <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Line type="monotone" dataKey={yKey} stroke={color} strokeWidth={3} dot={{ r: 4, fill: "var(--lime)" }} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
