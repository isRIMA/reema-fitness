import { expect, test } from "@playwright/test";
import path from "node:path";
import { motivationForDay } from "../src/lib/motivation";

test("full fitness tracker flow against local supabase without login", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/");
  await page.waitForURL(/dashboard/, { timeout: 30000 });
  await expect(page.getByRole("link", { name: "تسجيل الدخول" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "تسجيل الخروج" })).toHaveCount(0);

  await page.goto("/login");
  await page.waitForURL(/dashboard/, { timeout: 15000 });

  await page.goto("/settings");
  await page.getByLabel("العمر").fill("30");
  await page.getByLabel("الطول (سم)").fill("180");
  await page.getByLabel("الوزن الحالي (كغ)").fill("80");
  await page.getByLabel("الجنس").selectOption("male");
  await page.getByLabel("مستوى النشاط").selectOption("moderate");
  await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
  await expect(page.getByText("حُفظت الإعدادات")).toBeVisible();

  await page.goto("/nutrition");
  await page.getByRole("button", { name: "إضافة طعام" }).click();
  await page.getByRole("button", { name: "إدخال يدوي" }).click();
  await page.getByLabel("اسم الطعام").fill("صدر دجاج");
  await expect(page.getByLabel("الكمية")).toHaveCount(0);
  await expect(page.getByLabel("الوحدة")).toHaveCount(0);
  await expect(page.getByLabel("أساس القيم")).toHaveCount(0);
  await page.getByLabel("السعرات").fill("247.5");
  await page.getByLabel("البروتين").fill("46.5");
  await page.getByLabel("الكربوهيدرات").fill("0");
  await page.getByLabel("الدهون").fill("5.4");
  await expect(page.getByText("قيم هذا الصنف: 247.5")).toBeVisible();
  await page.getByRole("button", { name: "حفظ", exact: true }).click();
  await expect(page.getByText("صدر دجاج")).toBeVisible();
  await expect(page.getByText("صدر دجاج").first()).toBeVisible();
  await expect(page.getByText("247.5 سعرة").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "تعديل", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "تعديل فطور" }).click();
  await page.getByRole("button", { name: /صدر دجاج/ }).click();
  await expect(page.getByRole("button", { name: "تعديل", exact: true })).toBeVisible();

  await page.goto("/body?add=1");
  await expect(page.getByRole("heading", { name: "قياسات الجسم" })).toBeVisible();
  await expect(page.getByRole("button", { name: "إضافة وزن" })).toBeVisible();
  await page.getByRole("button", { name: "إضافة وزن" }).click();
  await page.getByLabel("الوزن").last().fill("80.4");
  await page.getByRole("button", { name: "متابعة/حفظ" }).click();
  await expect(page.getByText("80.4").first()).toBeVisible({ timeout: 15000 });

  await page.getByRole("button", { name: "تسجيل قياس" }).click();
  await page.getByRole("button", { name: "إضافة قياسات (سم)" }).click();
  await expect(page.getByText("1 من 8")).toBeVisible();
  await page.getByRole("button", { name: "تخطي" }).click();
  await page.getByLabel("الخصر").last().fill("84");
  await page.getByRole("button", { name: "التالي" }).click();
  for (let step = 0; step < 6; step += 1) {
    await page.getByRole("button", { name: "تخطي" }).click();
  }
  await expect(page.getByText("84").first()).toBeVisible({ timeout: 15000 });

  await page.goto("/inbody");
  await page.getByRole("button", { name: "إضافة تقرير" }).click();
  await page.getByLabel("ملف PDF أو صورة").setInputFiles(path.join(__dirname, "fixtures/inbody.pdf"));
  await page.getByLabel("الوزن كغ").fill("80.4");
  await page.getByLabel("الكتلة العضلية الهيكلية كغ").fill("35.2");
  await page.getByLabel("كتلة الدهون كغ").fill("14.1");
  await page.getByLabel("نسبة الدهون %").fill("17.5");
  await page.getByRole("button", { name: "حفظ بعد المراجعة" }).click();
  await expect(page.getByText("عضل 35.2")).toBeVisible();
  await expect(page.getByRole("button", { name: "الملف" })).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("link", { name: "مكتبة التمارين" }).click();
  await page.getByPlaceholder("اسم التمرين").fill("ضغط صدر");
  await page.getByPlaceholder("العضلة المستهدفة").fill("صدر");
  await page.getByRole("button", { name: "إضافة", exact: true }).click();
  await expect(page.getByText("ضغط صدر")).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("link", { name: "الخطط" }).click();
  await page.getByPlaceholder("اسم الخطة").fill("خطة اختبار");
  await page.getByRole("button", { name: "خطة جديدة" }).click();
  await expect(page.getByText("خطة اختبار")).toBeVisible();
  const dayCard = page.locator(".card").filter({ hasText: "حصة 1" });
  await dayCard.getByPlaceholder("أقل تكرار").fill("8");
  await dayCard.getByPlaceholder("أعلى تكرار").fill("12");
  await dayCard.getByRole("button", { name: "إضافة للترتيب" }).click();
  await expect(dayCard.getByText("ضغط صدر · 3×8-12")).toBeVisible();
  await dayCard.getByRole("link", { name: "معاينة الحصة" }).click();
  await page.waitForURL(/workouts\/day\//, { timeout: 30000 });
  await expect(page.getByRole("button", { name: "ابدئي تمرين اليوم" })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "ابدئي تمرين اليوم" }).click();
  await page.waitForURL(/workouts\/session\//, { timeout: 30000 });
  await page.getByPlaceholder("كجم").first().fill("40");
  await page.getByPlaceholder("كجم").first().blur();
  await page.getByPlaceholder("تكرار").first().fill("10");
  await page.getByPlaceholder("تكرار").first().blur();
  await page.getByRole("button", { name: "تعليم كمكتملة" }).first().click();
  await page.getByRole("button", { name: "حفظ الجلسة" }).click();
  await page.waitForURL(/workouts\?tab=log/, { timeout: 30000 });
  await expect(page.getByRole("button", { name: "السجل" })).toBeVisible();
  await expect(page.getByText("حصة 1")).toBeVisible();

  await page.goto("/workouts");
  await page.getByRole("button", { name: "كارديو" }).click();
  await page.getByRole("button", { name: "جهاز السير" }).click();
  await page.getByLabel("المدة بالدقائق").fill("20");
  await page.getByLabel("السعرات المحروقة").fill("120");
  await page.getByLabel("المسافة كم").fill("1.5");
  await page.getByRole("button", { name: "حفظ الكارديو" }).click();
  await expect(page.getByRole("button", { name: "جهاز السير" })).toBeVisible();

  await page.getByRole("button", { name: "جهاز السير" }).click();
  await page.getByLabel("جولات السير").check();
  await page.getByLabel("لفل أ").fill("8");
  await page.getByLabel("كم دقيقة").first().fill("1");
  await page.getByLabel("لفل ب").fill("3");
  await page.getByLabel("كم دقيقة").nth(1).fill("2");
  await page.getByLabel("عدد التكرارات").fill("3");
  await page.getByRole("button", { name: "إنشاء الجولات" }).click();
  await expect(page.getByText("مجموع الدقائق: 9")).toBeVisible();
  await page.getByLabel("المسافة كم").fill("2.4");
  await page.getByLabel("السعرات المحروقة").fill("210");
  await page.getByRole("button", { name: "حفظ الكارديو" }).click();
  await page.getByRole("button", { name: "السجل" }).click();
  await expect(page.getByText("جهاز السير").first()).toBeVisible();
  await page.getByText("جهاز السير").first().click();
  await expect(page.getByText("6 جولات · 9 د · لفل 3–8")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "إغلاق" }).click();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: /خطوات/ }).click();
  await page.getByLabel("عدد الخطوات").fill("3695");
  await page.getByRole("button", { name: "حفظ الخطوات" }).click();
  await expect(page.getByText("3,695")).toBeVisible();

  await page.goto("/settings");
  await page.getByLabel("هدف الخطوات اليومية").fill("9000");
  await page.getByRole("button", { name: "حفظ الإعدادات" }).click();
  await expect(page.getByText("حُفظت الإعدادات")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText(motivationForDay())).toBeVisible({ timeout: 20000 });
  await expect(page.locator(".dash-hero").getByText("المستهلك", { exact: true })).toHaveCount(2);
  await expect(page.locator(".dash-hero").getByText("السعرات", { exact: true })).toBeVisible();
  await expect(page.locator(".dash-hero").getByText("المستهلكات")).toHaveCount(0);
  await expect(page.locator(".dash-hero").getByText("الهدف")).toHaveCount(0);
  await expect(page.getByText("247.5").first()).toBeVisible();

  await page.goto("/calendar");
  await expect(page.getByRole("heading")).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("link", { name: "الخطط" }).click();
  await page.getByRole("button", { name: "إضافة خطة ريما: علوي/سفلي" }).click();
  await expect(page.getByText("علوي 1").first()).toBeVisible({ timeout: 20000 });

  await page.goto("/workouts");
  await expect(page.getByRole("link", { name: /علوي 1/ })).toBeVisible({ timeout: 20000 });
  await expect(page.getByRole("link", { name: /علوي 2/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /سفلي 1/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /سفلي 2/ })).toBeVisible();
  await page.getByRole("link", { name: /سفلي 1/ }).click();
  await expect(page.getByText("ثني الرجل منبطحة")).toBeVisible({ timeout: 15000 });
  await expect(page.getByText("رفعة رومانية")).toHaveCount(0);
  await page.goto("/workouts");
  await page.getByRole("link", { name: /علوي 1/ }).click();
  await page.waitForURL(/workouts\/day\//, { timeout: 30000 });
  await expect(page.getByText("ضغط صدر مائل بالدمبل")).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("button", { name: "ابدئي تمرين اليوم" })).toBeVisible();

  await page.goto("/analytics");
  await expect(page.getByRole("heading", { name: "التحليلات" })).toBeVisible();

  await page.goto("/data");
  await expect(page.getByText("البيانات والنسخ الاحتياطي")).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "تنزيل نسخة JSON كاملة" }).click();
  const download = await downloadPromise;
  const backupPath = path.join(__dirname, "../test-results/backup.json");
  await download.saveAs(backupPath);
  await expect(page.getByText("تم تنزيل النسخة الاحتياطية")).toBeVisible();

  await page.goto("/nutrition");
  await expect(page.getByText("صدر دجاج")).toBeVisible();

  await page.goto("/data");
  await page.locator('input[type="file"][accept="application/json"]').setInputFiles(backupPath);
  await expect(page.getByText("اكتمل الاستيراد")).toBeVisible({ timeout: 20000 });

  await page.goto("/nutrition");
  await expect(page.getByText("صدر دجاج")).toBeVisible();
  await page.goto("/inbody");
  await expect(page.getByText("عضل 35.2")).toBeVisible();
});
