import Link from "next/link";
import { EXERCISE_IMAGE_CREDITS } from "@/lib/exercise-media";

export default function WorkoutCreditsPage() {
  return (
    <div className="space-y-4">
      <Link href="/workouts" className="text-sm font-semibold text-teal">العودة للتمارين</Link>
      <h1 className="text-2xl font-bold">نسب صور التمارين</h1>
      <p className="text-sm leading-7 text-muted">
        الصور مأخوذة من wger ومن ويكيميديا كومنز برخص تسمح بإعادة الاستخدام مع ذكر المؤلف. صورة Dead Bug رسم توضيحي للتطبيق لأن المصادر المرخّصة لم توفّر صورة لهذا التمرين. يمكنك استبدال أي صورة من مكتبة التمارين.
      </p>
      <div className="space-y-2">
        {EXERCISE_IMAGE_CREDITS.map((item) => (
          <article key={item.file} className="card p-4 text-sm">
            <div className="font-bold">{item.exercise}</div>
            <p>{item.author} · {item.license}</p>
            <a className="text-teal" href={item.source} target="_blank" rel="noreferrer">{item.source}</a>
          </article>
        ))}
      </div>
    </div>
  );
}
