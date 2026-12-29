"use client";

import { FormEvent, Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useApp } from "@/components/providers/AppProviders";
import { Modal } from "@/components/ui/Modal";
import { EmptyState } from "@/components/ui/EmptyState";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { DateStrip } from "@/components/ui/DateStrip";
import { PillTabs } from "@/components/ui/PillTabs";
import { BookOpen, ChefHat, Copy, Flame, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { currentUserId, n } from "@/lib/db";
import { errorMessage } from "@/lib/errors";
import { mealEntrySchema } from "@/lib/validations";
import { addDaysISO, endOfMonth, endOfWeek, formatArabicDate, formatNumber, startOfMonth, startOfWeek, todayISO } from "@/lib/format";
import { adherencePercent, recipePerServing, scaleNutrients, sumNutrients } from "@/lib/calc/nutrition";
import {
  MEAL_LABELS,
  type FavoriteMeal,
  type FavoriteMealItem,
  type Food,
  type MealEntry,
  type MealType,
  type QuantityUnit,
  type Recipe,
  type RecipeIngredient,
} from "@/lib/types";

const MEALS: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

function NutritionInner() {
  const { profile, toast } = useApp();
  const params = useSearchParams();
  const requestedDate = params.get("date");
  const [date, setDate] = useState(requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : todayISO());
  const [entries, setEntries] = useState<MealEntry[]>([]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [favorites, setFavorites] = useState<FavoriteMeal[]>([]);
  const [range, setRange] = useState<"day" | "week" | "month">("day");
  const [rangeEntries, setRangeEntries] = useState<MealEntry[]>([]);
  const [addOpen, setAddOpen] = useState(params.get("add") === "1");
  const [edit, setEdit] = useState<MealEntry | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editingMeal, setEditingMeal] = useState<MealType | null>(null);
  const [pickedItem, setPickedItem] = useState<MealEntry | null>(null);

  async function load() {
    if (!profile) return;
    setLoading(true);
    const supabase = createClient();
    try {
      const from = range === "week" ? startOfWeek(date, profile.week_start_day) : range === "month" ? startOfMonth(date) : date;
      const to = range === "week" ? endOfWeek(date, profile.week_start_day) : range === "month" ? endOfMonth(date) : date;
      const [entryRes, foodRes, recipeRes, favRes, rangeRes] = await Promise.all([
        supabase.from("meal_entries").select("*").eq("entry_date", date).order("created_at"),
        supabase.from("foods").select("*").order("name"),
        supabase.from("recipes").select("*").order("name"),
        supabase.from("favorite_meals").select("*").order("created_at", { ascending: false }),
        supabase.from("meal_entries").select("*").gte("entry_date", from).lte("entry_date", to),
      ]);
      for (const res of [entryRes, foodRes, recipeRes, favRes, rangeRes]) if (res.error) throw res.error;
      setEntries((entryRes.data ?? []) as MealEntry[]);
      setFoods((foodRes.data ?? []) as Food[]);
      setRecipes((recipeRes.data ?? []) as Recipe[]);
      setFavorites((favRes.data ?? []) as FavoriteMeal[]);
      setRangeEntries((rangeRes.data ?? []) as MealEntry[]);
    } catch (err) {
      toast(errorMessage(err, "تعذر تحميل سجل التغذية"), "err");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function loadNutrition() {
      await load();
      if (!active) return;
    }
    void loadNutrition();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, range, profile?.id]);

  const totals = useMemo(() => sumNutrients(entries.map(asNutrients)), [entries]);
  const rangeTotals = useMemo(() => sumNutrients(rangeEntries.map(asNutrients)), [rangeEntries]);
  const rangeDays = useMemo(() => new Set(rangeEntries.map((item) => item.entry_date)).size || 1, [rangeEntries]);

  async function removeEntry(id: string) {
    if (!confirm("حذف هذا الصنف من السجل؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("meal_entries").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else {
      toast("تم الحذف");
      void load();
    }
  }

  async function favoriteItem(item: MealEntry) {
    const supabase = createClient();
    const userId = await currentUserId();
    const { data, error } = await supabase.from("favorite_meals").insert({
      user_id: userId,
      name: item.name,
      meal_type: item.meal_type,
    }).select("*").single();
    if (error || !data) {
      toast(error?.message || "تعذر الحفظ", "err");
      return;
    }
    const { error: itemError } = await supabase.from("favorite_meal_items").insert({
      favorite_meal_id: data.id,
      user_id: userId,
      food_id: item.food_id,
      recipe_id: item.recipe_id,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      basis: item.basis,
      base_calories: item.base_calories,
      base_protein_g: item.base_protein_g,
      base_carbs_g: item.base_carbs_g,
      base_fat_g: item.base_fat_g,
      grams_per_serving: item.grams_per_serving,
      calories: item.calories,
      protein_g: item.protein_g,
      carbs_g: item.carbs_g,
      fat_g: item.fat_g,
      sort_order: 0,
    });
    if (itemError) toast(itemError.message, "err");
    else {
      toast("حُفظ في المفضلة");
      setPickedItem(null);
      void load();
    }
  }

  async function removeFavorite(id: string) {
    if (!confirm("حذف هذه الوجبة المفضلة؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("favorite_meals").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else {
      toast("حُذفت الوجبة المفضلة");
      void load();
    }
  }

  async function addFavoriteMeal(fav: FavoriteMeal) {
    const supabase = createClient();
    const userId = await currentUserId();
    const { data, error } = await supabase.from("favorite_meal_items").select("*").eq("favorite_meal_id", fav.id);
    if (error) {
      toast(error.message, "err");
      return;
    }
    const items = (data ?? []) as FavoriteMealItem[];
    const { error: insertError } = await supabase.from("meal_entries").insert(
      items.map((item) => ({
        user_id: userId,
        entry_date: date,
        meal_type: fav.meal_type,
        food_id: item.food_id,
        recipe_id: item.recipe_id,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        basis: item.basis,
        base_calories: item.base_calories,
        base_protein_g: item.base_protein_g,
        base_carbs_g: item.base_carbs_g,
        base_fat_g: item.base_fat_g,
        grams_per_serving: item.grams_per_serving,
        calories: item.calories,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fat_g: item.fat_g,
      })),
    );
    if (insertError) toast(insertError.message, "err");
    else {
      toast("أُضيفت الوجبة المفضلة");
      void load();
    }
  }

  if (!profile) return <p className="py-10 text-center text-muted">جارٍ التحميل...</p>;

  return (
    <div className="space-y-4">
      <DateStrip value={date} onChange={setDate} title="التغذية والسعرات" />

      <PillTabs
        value={range}
        onChange={setRange}
        items={[
          { id: "day", label: "اليوم" },
          { id: "week", label: "أسبوعي" },
          { id: "month", label: "شهري" },
        ]}
      />

      <section className="card p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <MacroRing label="السعرات" value={totals.calories} target={profile.calorie_target} unit="" />
          <MacroRing label="البروتين" value={totals.protein_g} target={n(profile.protein_target_g)} unit="غ" />
          <MacroRing label="الكارب" value={totals.carbs_g} target={n(profile.carbs_target_g)} unit="غ" />
          <MacroRing label="الدهون" value={totals.fat_g} target={n(profile.fat_target_g)} unit="غ" />
        </div>
      </section>

      <section className="card p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold">السعرات الحرارية</h2>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-teal-soft text-teal">
            <Flame size={20} />
          </span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-card">
          <div className="h-full rounded-full bg-lime" style={{ width: `${Math.min(100, adherencePercent(totals.calories, profile.calorie_target))}%` }} />
        </div>
        <div className="mt-3 text-3xl font-extrabold">
          {formatNumber(totals.calories, 1)} / {formatNumber(profile.calorie_target)} kcal
        </div>
      </section>

      <section className="grid grid-cols-3 gap-2">
        <MacroCard title="البروتين" icon="🥩" value={totals.protein_g} target={n(profile.protein_target_g)} />
        <MacroCard title="الدهون" icon="🥑" value={totals.fat_g} target={n(profile.fat_target_g)} />
        <MacroCard title="الكارب" icon="🌽" value={totals.carbs_g} target={n(profile.carbs_target_g)} />
      </section>

      <div className="grid grid-cols-4 gap-2">
        <IconAction label="إضافة طعام" tone="teal" onClick={() => setAddOpen(true)}><Plus size={22} /></IconAction>
        <IconAction label="نسخ من يوم سابق" tone="lime" onClick={() => setCopyOpen(true)}><Copy size={22} /></IconAction>
        <IconAction label="مكتبة الأطعمة" tone="amber" onClick={() => setLibraryOpen(true)}><BookOpen size={22} /></IconAction>
        <IconAction label="الوصفات" tone="teal" onClick={() => setRecipeOpen(true)}><ChefHat size={22} /></IconAction>
      </div>

      {range !== "day" ? (
        <section className="card p-4">
          <h2 className="font-bold">ملخص {range === "week" ? "الأسبوع" : "الشهر"}</h2>
          <p className="mt-2 text-sm text-muted">
            المجموع {formatNumber(rangeTotals.calories)} سعرة · المتوسط اليومي {formatNumber(rangeTotals.calories / rangeDays)} سعرة ·
            بروتين {formatNumber(rangeTotals.protein_g / rangeDays, 1)} غ
          </p>
        </section>
      ) : null}

      {loading ? <p className="text-muted">جارٍ تحميل الوجبات...</p> : null}

      {MEALS.map((meal) => {
        const items = entries.filter((item) => item.meal_type === meal);
        const mealTotal = sumNutrients(items.map(asNutrients));
        return (
          <section key={meal} className="card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold">{MEAL_LABELS[meal]}</h2>
                <p className="text-xs text-muted">{formatNumber(mealTotal.calories)} سعرة</p>
              </div>
              <button
                type="button"
                className={`flex h-10 w-10 items-center justify-center rounded-full ${editingMeal === meal ? "bg-lime text-[#1e2a32]" : "bg-teal-soft text-teal-deep"}`}
                aria-label={`تعديل ${MEAL_LABELS[meal]}`}
                onClick={() => {
                  setEditingMeal((current) => (current === meal ? null : meal));
                  setPickedItem(null);
                }}
              >
                <Pencil size={18} />
              </button>
            </div>
            {items.length === 0 ? (
              <EmptyState title="لا توجد أصناف" hint="أضف طعاماً أو انسخ وجبة سابقة" />
            ) : (
              <ul className="space-y-2">
                {items.map((item) => (
                  <li key={item.id} className="rounded-2xl bg-bg px-3 py-2">
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 text-right"
                      onClick={() => {
                        if (editingMeal === meal) setPickedItem(item);
                      }}
                    >
                      <div>
                        <div className="font-semibold">{item.name}</div>
                        <div className="text-xs text-muted">
                          {formatNumber(n(item.quantity), 1)} {unitLabel(item.unit)} · {formatNumber(n(item.calories), 1)} سعرة · ب {formatNumber(n(item.protein_g), 1)} · ك {formatNumber(n(item.carbs_g), 1)} · د {formatNumber(n(item.fat_g), 1)}
                        </div>
                      </div>
                    </button>
                    {editingMeal === meal && pickedItem?.id === item.id ? (
                      <div className="mt-2 flex gap-2">
                        <button type="button" className="btn btn-ghost px-3 py-1 text-xs" aria-label="تعديل" onClick={() => setEdit(item)}>
                          <Pencil size={14} /> تعديل
                        </button>
                        <button type="button" className="btn btn-danger px-3 py-1 text-xs" aria-label="حذف" onClick={() => void removeEntry(item.id)}>
                          <Trash2 size={14} /> حذف
                        </button>
                        <button type="button" className="btn btn-ghost px-3 py-1 text-xs" aria-label="مفضلة" onClick={() => void favoriteItem(item)}>
                          <Star size={14} /> مفضلة
                        </button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {favorites.length ? (
        <section className="card p-4">
          <h2 className="mb-3 font-bold">الوجبات المفضلة</h2>
          <div className="flex flex-wrap gap-2">
            {favorites.map((fav) => (
              <span key={fav.id} className="inline-flex items-center gap-1">
                <button className="btn btn-ghost" onClick={() => void addFavoriteMeal(fav)}>
                  {fav.name}
                </button>
                <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => void removeFavorite(fav.id)}>حذف</button>
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {addOpen || edit ? (
        <AddFoodModal
          key={edit?.id ?? "new"}
          open
          entry={edit}
          date={date}
          foods={foods}
          recipes={recipes}
          onClose={() => {
            setAddOpen(false);
            setEdit(null);
          }}
          onSaved={() => {
            setAddOpen(false);
            setEdit(null);
            void load();
          }}
        />
      ) : null}
      <FoodLibraryModal open={libraryOpen} foods={foods} onClose={() => setLibraryOpen(false)} onChanged={() => void load()} />
      <RecipeModal open={recipeOpen} foods={foods} recipes={recipes} onClose={() => setRecipeOpen(false)} onChanged={() => void load()} />
      <CopyModal
        open={copyOpen}
        date={date}
        onClose={() => setCopyOpen(false)}
        onCopied={() => {
          setCopyOpen(false);
          void load();
        }}
      />
    </div>
  );
}

function asNutrients(item: { calories: number; protein_g: number; carbs_g: number; fat_g: number }) {
  return { calories: n(item.calories), protein_g: n(item.protein_g), carbs_g: n(item.carbs_g), fat_g: n(item.fat_g) };
}

function unitLabel(unit: QuantityUnit) {
  return unit === "g" ? "غ" : unit === "ml" ? "مل" : "حصة";
}

function IconAction({
  label,
  tone,
  onClick,
  children,
}: {
  label: string;
  tone: "teal" | "lime" | "amber";
  onClick: () => void;
  children: React.ReactNode;
}) {
  const circle = tone === "lime" ? "bg-lime text-[#1e2a32]" : tone === "amber" ? "bg-amber text-white" : "bg-teal text-white";
  return (
    <button type="button" className="flex flex-col items-center gap-1" onClick={onClick} aria-label={label}>
      <span className={`flex h-14 w-14 items-center justify-center rounded-full ${circle}`}>{children}</span>
      <span className="text-[11px] font-bold text-muted">{label}</span>
    </button>
  );
}

function MacroRing({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <ProgressRing
        value={adherencePercent(value, target)}
        label={`${adherencePercent(value, target)}%`}
        sub={label}
        size={92}
      />
      <div className="text-[11px] text-muted">{formatNumber(value, 1)}{unit ? ` ${unit}` : ""}</div>
    </div>
  );
}

function MacroCard({ title, icon, value, target }: { title: string; icon: string; value: number; target: number }) {
  const pct = Math.min(100, adherencePercent(value, target));
  return (
    <div className="card p-3">
      <div className="flex items-center justify-between gap-1">
        <div className="text-sm font-extrabold">{title}</div>
        <div className="text-lg" aria-hidden>{icon}</div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg">
        <div className="h-full rounded-full bg-teal" style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-2 text-sm font-extrabold">{formatNumber(value, 1)} / {formatNumber(target)}g</div>
    </div>
  );
}

function AddFoodModal({
  open,
  entry,
  date,
  foods,
  recipes,
  onClose,
  onSaved,
}: {
  open: boolean;
  entry: MealEntry | null;
  date: string;
  foods: Food[];
  recipes: Recipe[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useApp();
  const [mode, setMode] = useState<"search" | "manual" | "recipe">(entry ? "manual" : "manual");
  const [query, setQuery] = useState("");
  const [meal, setMeal] = useState<MealType>(entry?.meal_type ?? "breakfast");
  const [name, setName] = useState(entry?.name ?? "");
  const [calories, setCalories] = useState(entry ? String(entry.calories) : "");
  const [protein, setProtein] = useState(entry ? String(entry.protein_g) : "");
  const [carbs, setCarbs] = useState(entry ? String(entry.carbs_g) : "");
  const [fat, setFat] = useState(entry ? String(entry.fat_g) : "");
  const [foodId, setFoodId] = useState<string | null>(entry?.food_id ?? null);
  const [recipeId, setRecipeId] = useState<string | null>(entry?.recipe_id ?? null);
  const [saveFood, setSaveFood] = useState(false);
  const [saving, setSaving] = useState(false);

  const preview = {
    calories: Number(calories || 0),
    protein_g: Number(protein || 0),
    carbs_g: Number(carbs || 0),
    fat_g: Number(fat || 0),
  };

  function pickFood(food: Food) {
    setFoodId(food.id);
    setRecipeId(null);
    setName(food.name);
    setCalories(String(food.calories));
    setProtein(String(food.protein_g));
    setCarbs(String(food.carbs_g));
    setFat(String(food.fat_g));
    setMode("search");
  }

  async function pickRecipe(recipe: Recipe) {
    const supabase = createClient();
    const { data, error } = await supabase.from("recipe_ingredients").select("*").eq("recipe_id", recipe.id);
    if (error) {
      toast(error.message, "err");
      return;
    }
    const per = recipePerServing(
      ((data ?? []) as RecipeIngredient[]).map(asNutrients),
      n(recipe.servings),
    );
    setRecipeId(recipe.id);
    setFoodId(null);
    setName(recipe.name);
    setCalories(String(per.calories));
    setProtein(String(per.protein_g));
    setCarbs(String(per.carbs_g));
    setFat(String(per.fat_g));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const quantity = entry ? Number(entry.quantity) : 1;
    const unit = entry?.unit ?? "serving";
    const basis = entry?.basis ?? "per_serving";
    const parsed = mealEntrySchema.safeParse({
      name,
      quantity,
      unit,
      meal_type: meal,
      calories: preview.calories,
      protein_g: preview.protein_g,
      carbs_g: preview.carbs_g,
      fat_g: preview.fat_g,
    });
    if (!parsed.success) {
      toast(parsed.error.issues[0]?.message || "تحقق من بيانات الطعام", "err");
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const userId = await currentUserId();
      let savedFoodId = foodId;
      if (saveFood && !foodId) {
        const { data, error } = await supabase
          .from("foods")
          .insert({
            user_id: userId,
            name,
            basis: "per_serving",
            calories: Number(calories || 0),
            protein_g: Number(protein || 0),
            carbs_g: Number(carbs || 0),
            fat_g: Number(fat || 0),
            grams_per_serving: null,
          })
          .select("id")
          .single();
        if (error) throw error;
        savedFoodId = data.id;
      }
      const payload = {
        user_id: userId,
        entry_date: date,
        meal_type: meal,
        food_id: savedFoodId,
        recipe_id: recipeId,
        name,
        quantity,
        unit,
        basis,
        base_calories: preview.calories,
        base_protein_g: preview.protein_g,
        base_carbs_g: preview.carbs_g,
        base_fat_g: preview.fat_g,
        grams_per_serving: entry?.grams_per_serving ?? null,
        calories: preview.calories,
        protein_g: preview.protein_g,
        carbs_g: preview.carbs_g,
        fat_g: preview.fat_g,
      };
      const result = entry
        ? await supabase.from("meal_entries").update(payload).eq("id", entry.id)
        : await supabase.from("meal_entries").insert(payload);
      if (result.error) throw result.error;
      toast(entry ? "تم التعديل" : "تمت الإضافة");
      onSaved();
    } catch (err) {
      toast(errorMessage(err, "تعذر حفظ الطعام"), "err");
    } finally {
      setSaving(false);
    }
  }

  const filtered = foods.filter((food) => !query || food.name.includes(query));

  return (
    <Modal open={open} title={entry ? "تعديل صنف" : "إضافة طعام"} onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className={`btn ${mode === "search" ? "btn-lime" : "btn-ghost"}`} onClick={() => setMode("search")}>بحث في المحفوظ</button>
        <button type="button" className={`btn ${mode === "manual" ? "btn-lime" : "btn-ghost"}`} onClick={() => setMode("manual")}>إدخال يدوي</button>
        <button type="button" className={`btn ${mode === "recipe" ? "btn-lime" : "btn-ghost"}`} onClick={() => setMode("recipe")}>وصفة</button>
      </div>
      {mode === "search" ? (
        <div className="mb-3">
          <input className="field" placeholder="ابحث باسم الطعام" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
            {filtered.filter((food) => !query || food.name.includes(query)).map((food) => (
              <button key={food.id} type="button" className="block w-full rounded-xl bg-bg px-3 py-2 text-right text-sm" onClick={() => pickFood(food)}>
                {food.name} {food.is_favorite ? "★" : ""}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {mode === "recipe" ? (
        <div className="mb-3 max-h-40 space-y-1 overflow-y-auto">
          {recipes.map((recipe) => (
            <button key={recipe.id} type="button" className="block w-full rounded-xl bg-bg px-3 py-2 text-right text-sm" onClick={() => void pickRecipe(recipe)}>
              {recipe.name}
            </button>
          ))}
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">اسم الطعام<input className="field mt-1" required value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="text-sm">الوجبة
          <select className="field mt-1" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>
            {MEALS.map((item) => <option key={item} value={item}>{MEAL_LABELS[item]}</option>)}
          </select>
        </label>
        <label className="text-sm">السعرات<input className="field mt-1" type="number" step="0.1" required value={calories} onChange={(e) => setCalories(e.target.value)} /></label>
        <label className="text-sm">البروتين<input className="field mt-1" type="number" step="0.1" required value={protein} onChange={(e) => setProtein(e.target.value)} /></label>
        <label className="text-sm">الكربوهيدرات<input className="field mt-1" type="number" step="0.1" required value={carbs} onChange={(e) => setCarbs(e.target.value)} /></label>
        <label className="text-sm">الدهون<input className="field mt-1" type="number" step="0.1" required value={fat} onChange={(e) => setFat(e.target.value)} /></label>
        {mode === "manual" && !entry ? (
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={saveFood} onChange={(e) => setSaveFood(e.target.checked)} />
            حفظ في مكتبة الأطعمة
          </label>
        ) : null}
        <div className="rounded-2xl bg-teal-soft p-3 text-sm sm:col-span-2">
          {`قيم هذا الصنف: ${formatNumber(preview.calories, 1)} سعرة · بروتين ${formatNumber(preview.protein_g, 1)} · كارب ${formatNumber(preview.carbs_g, 1)} · دهون ${formatNumber(preview.fat_g, 1)}`}
        </div>
        <button className="btn btn-primary sm:col-span-2" disabled={saving}>{saving ? "جارٍ الحفظ..." : "حفظ"}</button>
      </form>
    </Modal>
  );
}

function FoodLibraryModal({ open, foods, onClose, onChanged }: { open: boolean; foods: Food[]; onClose: () => void; onChanged: () => void }) {
  const { toast } = useApp();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Food | null>(null);

  async function toggleFav(food: Food) {
    const supabase = createClient();
    const { error } = await supabase.from("foods").update({ is_favorite: !food.is_favorite }).eq("id", food.id);
    if (error) toast(error.message, "err");
    else onChanged();
  }

  async function remove(id: string) {
    if (!confirm("حذف هذا الطعام من المكتبة؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("foods").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else onChanged();
  }

  return (
    <Modal open={open} title="مكتبة الأطعمة" onClose={onClose} wide>
      <input className="field mb-3" placeholder="بحث" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="space-y-2">
        {foods.filter((food) => food.name.includes(query)).map((food) => (
          <div key={food.id} className="flex items-center justify-between rounded-2xl bg-bg px-3 py-2 text-sm">
            <div>
              <div className="font-semibold">{food.name}</div>
              <div className="text-xs text-muted">{food.basis} · {food.calories} سعرة</div>
            </div>
            <div className="flex gap-1">
              <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => void toggleFav(food)}>{food.is_favorite ? "إلغاء المفضلة" : "مفضلة"}</button>
              <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => setEditing(food)}>تعديل</button>
              <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => void remove(food.id)}>حذف</button>
            </div>
          </div>
        ))}
      </div>
      {editing ? <EditFoodForm food={editing} onDone={() => { setEditing(null); onChanged(); }} /> : null}
    </Modal>
  );
}

function EditFoodForm({ food, onDone }: { food: Food; onDone: () => void }) {
  const { toast } = useApp();
  const [name, setName] = useState(food.name);
  const [calories, setCalories] = useState(String(food.calories));
  const [protein, setProtein] = useState(String(food.protein_g));
  const [carbs, setCarbs] = useState(String(food.carbs_g));
  const [fat, setFat] = useState(String(food.fat_g));

  async function save(event: FormEvent) {
    event.preventDefault();
    const supabase = createClient();
    const { error } = await supabase.from("foods").update({
      name,
      calories: Number(calories),
      protein_g: Number(protein),
      carbs_g: Number(carbs),
      fat_g: Number(fat),
    }).eq("id", food.id);
    if (error) toast(error.message, "err");
    else {
      toast("تم تحديث الطعام");
      onDone();
    }
  }

  return (
    <form onSubmit={save} className="mt-4 grid gap-2 sm:grid-cols-2">
      <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
      <input className="field" value={calories} onChange={(e) => setCalories(e.target.value)} />
      <input className="field" value={protein} onChange={(e) => setProtein(e.target.value)} />
      <input className="field" value={carbs} onChange={(e) => setCarbs(e.target.value)} />
      <input className="field" value={fat} onChange={(e) => setFat(e.target.value)} />
      <button className="btn btn-primary">حفظ التعديل</button>
    </form>
  );
}

function RecipeModal({
  open,
  foods,
  recipes,
  onClose,
  onChanged,
}: {
  open: boolean;
  foods: Food[];
  recipes: Recipe[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useApp();
  const [name, setName] = useState("");
  const [servings, setServings] = useState("1");
  const [ingredients, setIngredients] = useState<{ name: string; quantity: string; unit: QuantityUnit; calories: string; protein: string; carbs: string; fat: string; foodId: string | null }[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);

  function addBlank() {
    setIngredients((prev) => [...prev, { name: "", quantity: "100", unit: "g", calories: "0", protein: "0", carbs: "0", fat: "0", foodId: null }]);
  }

  function applyFood(index: number, food: Food) {
    try {
      const scaled = scaleNutrients({
        basis: food.basis,
        quantity: Number(ingredients[index].quantity || 0),
        unit: ingredients[index].unit,
        gramsPerServing: food.grams_per_serving,
        base: { calories: n(food.calories), protein_g: n(food.protein_g), carbs_g: n(food.carbs_g), fat_g: n(food.fat_g) },
      });
      setIngredients((prev) => prev.map((item, i) => i === index ? {
        ...item,
        foodId: food.id,
        name: food.name,
        calories: String(scaled.calories),
        protein: String(scaled.protein_g),
        carbs: String(scaled.carbs_g),
        fat: String(scaled.fat_g),
      } : item));
    } catch (err) {
      toast(errorMessage(err), "err");
    }
  }

  async function startEdit(recipe: Recipe) {
    const supabase = createClient();
    const { data, error } = await supabase.from("recipe_ingredients").select("*").eq("recipe_id", recipe.id).order("sort_order");
    if (error) {
      toast(error.message, "err");
      return;
    }
    setEditingId(recipe.id);
    setName(recipe.name);
    setServings(String(recipe.servings));
    setIngredients(((data ?? []) as RecipeIngredient[]).map((item) => ({
      name: item.name,
      quantity: String(item.quantity),
      unit: item.unit,
      calories: String(item.calories),
      protein: String(item.protein_g),
      carbs: String(item.carbs_g),
      fat: String(item.fat_g),
      foodId: item.food_id,
    })));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const supabase = createClient();
    const userId = await currentUserId();
    const saved = editingId
      ? await supabase.from("recipes").update({ name, servings: Number(servings) }).eq("id", editingId).select("*").single()
      : await supabase.from("recipes").insert({ user_id: userId, name, servings: Number(servings) }).select("*").single();
    if (saved.error || !saved.data) {
      toast(saved.error?.message || "تعذر حفظ الوصفة", "err");
      return;
    }
    if (editingId) {
      const { error: clearError } = await supabase.from("recipe_ingredients").delete().eq("recipe_id", editingId);
      if (clearError) {
        toast(clearError.message, "err");
        return;
      }
    }
    const { error: ingError } = await supabase.from("recipe_ingredients").insert(
      ingredients.map((item, index) => ({
        recipe_id: saved.data.id,
        user_id: userId,
        food_id: item.foodId,
        name: item.name,
        quantity: Number(item.quantity),
        unit: item.unit,
        calories: Number(item.calories),
        protein_g: Number(item.protein),
        carbs_g: Number(item.carbs),
        fat_g: Number(item.fat),
        sort_order: index,
      })),
    );
    if (ingError) toast(ingError.message, "err");
    else {
      toast(editingId ? "عُدّلت الوصفة" : "حُفظت الوصفة");
      setEditingId(null);
      setName("");
      setIngredients([]);
      onChanged();
    }
  }

  async function remove(id: string) {
    if (!confirm("حذف الوصفة؟")) return;
    const supabase = createClient();
    const { error } = await supabase.from("recipes").delete().eq("id", id);
    if (error) toast(error.message, "err");
    else onChanged();
  }

  const per = ingredients.length
    ? recipePerServing(ingredients.map((item) => ({
        calories: Number(item.calories || 0),
        protein_g: Number(item.protein || 0),
        carbs_g: Number(item.carbs || 0),
        fat_g: Number(item.fat || 0),
      })), Number(servings || 1))
    : null;

  return (
    <Modal open={open} title="الوصفات الخاصة" onClose={onClose} wide>
      <div className="mb-4 space-y-2">
        {recipes.map((recipe) => (
          <div key={recipe.id} className="flex items-center justify-between rounded-2xl bg-bg px-3 py-2 text-sm">
            <span>{recipe.name} · {recipe.servings} حصة</span>
            <span className="flex gap-1">
              <button className="btn btn-ghost px-2 py-1 text-xs" onClick={() => void startEdit(recipe)}>تعديل</button>
              <button className="btn btn-danger px-2 py-1 text-xs" onClick={() => void remove(recipe.id)}>حذف</button>
            </span>
          </div>
        ))}
      </div>
      <form onSubmit={save} className="space-y-3">
        <input className="field" placeholder="اسم الوصفة" required value={name} onChange={(e) => setName(e.target.value)} />
        <input className="field" type="number" min="0.5" step="0.5" value={servings} onChange={(e) => setServings(e.target.value)} />
        {ingredients.map((item, index) => (
          <div key={index} className="grid gap-2 rounded-2xl bg-bg p-3 sm:grid-cols-4">
            <select className="field" value={item.foodId ?? ""} onChange={(e) => {
              const food = foods.find((f) => f.id === e.target.value);
              if (food) applyFood(index, food);
            }}>
              <option value="">مكوّن يدوي أو اختر طعاماً</option>
              {foods.map((food) => <option key={food.id} value={food.id}>{food.name}</option>)}
            </select>
            <input className="field" placeholder="الاسم" value={item.name} onChange={(e) => setIngredients((prev) => prev.map((row, i) => i === index ? { ...row, name: e.target.value } : row))} />
            <input className="field" value={item.quantity} onChange={(e) => {
              const quantity = e.target.value;
              const food = item.foodId ? foods.find((entry) => entry.id === item.foodId) : null;
              if (!food) {
                setIngredients((prev) => prev.map((row, i) => i === index ? { ...row, quantity } : row));
                return;
              }
              try {
                const scaled = scaleNutrients({
                  basis: food.basis,
                  quantity: Number(quantity || 0),
                  unit: item.unit,
                  gramsPerServing: food.grams_per_serving,
                  base: { calories: n(food.calories), protein_g: n(food.protein_g), carbs_g: n(food.carbs_g), fat_g: n(food.fat_g) },
                });
                setIngredients((prev) => prev.map((row, i) => i === index ? {
                  ...row,
                  quantity,
                  calories: String(scaled.calories),
                  protein: String(scaled.protein_g),
                  carbs: String(scaled.carbs_g),
                  fat: String(scaled.fat_g),
                } : row));
              } catch {
                setIngredients((prev) => prev.map((row, i) => i === index ? { ...row, quantity } : row));
              }
            }} />
            <input className="field" placeholder="سعرات المكوّن" value={item.calories} onChange={(e) => setIngredients((prev) => prev.map((row, i) => i === index ? { ...row, calories: e.target.value } : row))} />
            <input className="field" placeholder="بروتين" value={item.protein} onChange={(e) => setIngredients((prev) => prev.map((row, i) => i === index ? { ...row, protein: e.target.value } : row))} />
            <input className="field" placeholder="كارب" value={item.carbs} onChange={(e) => setIngredients((prev) => prev.map((row, i) => i === index ? { ...row, carbs: e.target.value } : row))} />
            <input className="field" placeholder="دهون" value={item.fat} onChange={(e) => setIngredients((prev) => prev.map((row, i) => i === index ? { ...row, fat: e.target.value } : row))} />
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={addBlank}>إضافة مكوّن</button>
        {per ? <p className="text-sm">لكل حصة: {per.calories} سعرة · ب {per.protein_g} · ك {per.carbs_g} · د {per.fat_g}</p> : null}
        <button className="btn btn-primary">{editingId ? "حفظ تعديل الوصفة" : "حفظ الوصفة"}</button>
      </form>
    </Modal>
  );
}

function CopyModal({ open, date, onClose, onCopied }: { open: boolean; date: string; onClose: () => void; onCopied: () => void }) {
  const { toast } = useApp();
  const [from, setFrom] = useState(addDaysISO(date, -1));
  const [meal, setMeal] = useState<MealType | "all">("all");

  async function copy() {
    const supabase = createClient();
    const userId = await currentUserId();
    let query = supabase.from("meal_entries").select("*").eq("entry_date", from);
    if (meal !== "all") query = query.eq("meal_type", meal);
    const { data, error } = await query;
    if (error) {
      toast(error.message, "err");
      return;
    }
    const rows = (data ?? []) as MealEntry[];
    if (!rows.length) {
      toast("لا توجد وجبات في ذلك اليوم", "err");
      return;
    }
    const { error: insertError } = await supabase.from("meal_entries").insert(
      rows.map((item) => ({
        user_id: userId,
        entry_date: date,
        meal_type: item.meal_type,
        food_id: item.food_id,
        recipe_id: item.recipe_id,
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        basis: item.basis,
        base_calories: item.base_calories,
        base_protein_g: item.base_protein_g,
        base_carbs_g: item.base_carbs_g,
        base_fat_g: item.base_fat_g,
        grams_per_serving: item.grams_per_serving,
        calories: item.calories,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fat_g: item.fat_g,
        notes: item.notes,
      })),
    );
    if (insertError) toast(insertError.message, "err");
    else {
      toast("تم النسخ");
      onCopied();
    }
  }

  return (
    <Modal open={open} title="نسخ وجبة من يوم سابق" onClose={onClose}>
      <DateStrip value={from} onChange={setFrom} title="اليوم المصدر" />
      <label className="mt-3 block text-sm">الوجبة
        <select className="field mt-1" value={meal} onChange={(e) => setMeal(e.target.value as MealType | "all")}>
          <option value="all">كل وجبات اليوم</option>
          {MEALS.map((item) => <option key={item} value={item}>{MEAL_LABELS[item]}</option>)}
        </select>
      </label>
      <button className="btn btn-primary mt-4 w-full" onClick={() => void copy()}>نسخ إلى {formatArabicDate(date, false)}</button>
    </Modal>
  );
}

export default function NutritionPage() {
  return (
    <Suspense fallback={<p className="py-10 text-center text-muted">جارٍ التحميل...</p>}>
      <NutritionInner />
    </Suspense>
  );
}
