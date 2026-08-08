import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Plus, Search, Star, ChevronLeft, ChevronRight, X, Trash2, Copy,
  Home, BookOpen, Target, Check, Loader2, ArrowLeft, UtensilsCrossed, History, Dumbbell, Leaf, Sun, Moon, Camera, ImagePlus
} from "lucide-react";

/* ---------------------------------- constants ---------------------------------- */

const MEALS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
  { key: "snack", label: "Snack" },
  { key: "dessert", label: "Dessert" },
];

const DARK_COLORS = {
  bg: "#0C0C0D",
  panel: "#1C1C1F",
  ink: "#F2F2EF",
  onInk: "#0C0C0D",
  gray: "#9A9B95",
  faint: "#4A4A4E",
  line: "rgba(255,255,255,0.08)",
  track: "#2B2B2F",
  accent: "#F2F2EF", // no extra color in dark mode — stays monochrome
};

const LIGHT_COLORS = {
  bg: "#F6F5F1",
  panel: "#FFFFFF",
  ink: "#17170F",
  onInk: "#FFFFFF",
  gray: "#54544B",
  faint: "#B7B6AC",
  line: "rgba(23,23,15,0.10)",
  track: "#ECEAE3",
  accent: "#3E7C4A", // fresh green — used only in light mode, for progress + emphasis
};

// Mutated once per render (in MacroTracker, before returning JSX) based on the
// user's theme choice. Every component reads COLORS.xxx directly, so as soon
// as this binding is reassigned and a render happens, the whole tree repaints
// with the new palette — no context plumbing needed.
let COLORS = DARK_COLORS;

function shadowsFor(theme) {
  return theme === "light"
    ? {
        SHADOW: "0 1px 0 rgba(255,255,255,0.6) inset, 0 12px 28px -16px rgba(20,20,20,0.18)",
        SHADOW_SM: "0 1px 0 rgba(255,255,255,0.6) inset, 0 8px 18px -12px rgba(20,20,20,0.16)",
      }
    : {
        SHADOW: "0 1px 0 rgba(255,255,255,0.03) inset, 0 12px 28px -14px rgba(0,0,0,0.55)",
        SHADOW_SM: "0 1px 0 rgba(255,255,255,0.03) inset, 0 8px 18px -10px rgba(0,0,0,0.55)",
      };
}

let SHADOW = shadowsFor("dark").SHADOW;
let SHADOW_SM = shadowsFor("dark").SHADOW_SM;

const UNIT_QUICK_PICKS = ["g", "oz", "cup", "egg", "slice", "scoop", "serving", "piece", "tortilla", "patty"];

const HEAVY = "'Oswald', 'Arial Narrow', sans-serif";
const BODY = "'Inter', ui-sans-serif, system-ui";

/* ---------------------------------- helpers ---------------------------------- */

function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

function dateKey(d) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isSameDay(a, b) {
  return dateKey(a) === dateKey(b);
}

function formatHeading(d) {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (isSameDay(d, today)) return "Today";
  if (isSameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function emptyMeals() {
  return { breakfast: [], lunch: [], dinner: [], snack: [], dessert: [] };
}

function sumMeals(meals) {
  const t = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  MEALS.forEach((m) => {
    (meals[m.key] || []).forEach((e) => {
      t.calories += e.calories; t.protein += e.protein; t.carbs += e.carbs; t.fat += e.fat;
    });
  });
  return t;
}

function lastNDateKeys(n) {
  const arr = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    arr.push({ key: dateKey(d), date: d });
  }
  return arr;
}

function buildHistoryStats(dayList, logsCache) {
  const sum = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  let loggedDays = 0;
  const daily = dayList.map(({ key, date }) => {
    const meals = logsCache[key];
    const hasEntries = meals ? MEALS.some((m) => (meals[m.key] || []).length > 0) : false;
    const t = meals ? sumMeals(meals) : { calories: 0, protein: 0, carbs: 0, fat: 0 };
    if (hasEntries) {
      loggedDays += 1;
      sum.calories += t.calories; sum.protein += t.protein; sum.carbs += t.carbs; sum.fat += t.fat;
    }
    return { key, calories: t.calories, label: date.toLocaleDateString(undefined, { weekday: "narrow" }) };
  });
  const divisor = loggedDays || 1;
  return {
    avg: { calories: sum.calories / divisor, protein: sum.protein / divisor, carbs: sum.carbs / divisor, fat: sum.fat / divisor },
    loggedDays,
    totalDays: dayList.length,
    daily,
  };
}

const DEFAULT_FOOD_LIBRARY = [
  { name: "Eggs", perAmount: 1, perUnit: "egg", calories: 70, protein: 6, carbs: 0.5, fat: 5, tags: ["breakfast"], favorite: true, notes: "" },
  { name: "Cottage Cheese", perAmount: 0.5, perUnit: "cup", calories: 90, protein: 12, carbs: 5, fat: 2.5, tags: ["breakfast", "snack"], favorite: true, notes: "" },
  { name: "Chicken Sausage", perAmount: 1, perUnit: "link", calories: 80, protein: 8, carbs: 2, fat: 4, tags: ["breakfast"], favorite: false, notes: "" },
  { name: "Chicken Breast", perAmount: 8, perUnit: "oz", calories: 280, protein: 52, carbs: 0, fat: 6, tags: ["lunch", "dinner"], favorite: true, notes: "" },
  { name: "White Rice", perAmount: 1, perUnit: "cup", calories: 205, protein: 4, carbs: 45, fat: 0.5, tags: ["lunch", "dinner"], favorite: false, notes: "" },
  { name: "Greek Yogurt", perAmount: 1, perUnit: "cup", calories: 150, protein: 20, carbs: 9, fat: 4, tags: ["breakfast", "snack"], favorite: true, notes: "" },
  { name: "93/7 Ground Beef", perAmount: 4, perUnit: "oz", calories: 160, protein: 23, carbs: 0, fat: 8, tags: ["lunch", "dinner"], favorite: false, notes: "" },
  { name: "Egg White", perAmount: 0.25, perUnit: "cup", calories: 33, protein: 6.7, carbs: 1, fat: 0, tags: ["breakfast"], favorite: false, notes: "" },
  { name: "Trader Joe's Turkey Burger", perAmount: 1, perUnit: "patty", calories: 180, protein: 22, carbs: 0, fat: 10, tags: ["lunch", "dinner"], favorite: false, notes: "" },
  { name: "Costco Sausage", perAmount: 1, perUnit: "link", calories: 170, protein: 13, carbs: 4, fat: 12, tags: ["breakfast"], favorite: false, notes: "" },
  { name: "Clementine", perAmount: 1, perUnit: "clementine", calories: 35, protein: 1, carbs: 9, fat: 0, tags: ["snack"], favorite: false, notes: "" },
  { name: "Salmon (Costco, frozen)", perAmount: 6, perUnit: "oz", calories: 170, protein: 28, carbs: 0, fat: 5, tags: ["lunch", "dinner"], favorite: false, notes: "" },
  { name: "Lox", perAmount: 2, perUnit: "oz", calories: 70, protein: 12, carbs: 0, fat: 2.5, tags: ["breakfast", "snack"], favorite: false, notes: "" },
  { name: "Oreo Yasso Bar", perAmount: 1, perUnit: "bar", calories: 90, protein: 5, carbs: 16, fat: 1, tags: ["snack", "dessert"], favorite: false, notes: "" },
  { name: "Ground Chicken (Wild Fork)", perAmount: 8, perUnit: "oz", calories: 240, protein: 41, carbs: 4, fat: 5, tags: ["lunch", "dinner"], favorite: false, notes: "" },
  { name: "Carb Free Costco Wrap", perAmount: 1, perUnit: "wrap", calories: 70, protein: 6, carbs: 19, fat: 3.5, tags: ["lunch", "dinner", "snack"], favorite: false, notes: "" },
  { name: "Trader Joe's Cheese Stick", perAmount: 1, perUnit: "stick", calories: 80, protein: 7, carbs: 1, fat: 5, tags: ["snack"], favorite: false, notes: "" },
  { name: "Wagyu Ground Beef (Costco)", perAmount: 8, perUnit: "oz", calories: 460, protein: 38, carbs: 0, fat: 46, tags: ["lunch", "dinner"], favorite: false, notes: "" },
  { name: "Turkey Bacon", perAmount: 1, perUnit: "slice", calories: 45, protein: 6, carbs: 0, fat: 2.5, tags: ["breakfast"], favorite: false, notes: "" },
  { name: "Chicken Parm Sausage", perAmount: 1, perUnit: "link", calories: 150, protein: 14, carbs: 1, fat: 10, tags: ["dinner"], favorite: false, notes: "" },
];

function seedFoods() {
  return DEFAULT_FOOD_LIBRARY.map((f) => ({ id: uid(), ...f }));
}

function mergeMissingDefaultFoods(existingFoods) {
  const existingNames = new Set(existingFoods.map((f) => f.name.trim().toLowerCase()));
  const missing = DEFAULT_FOOD_LIBRARY.filter((f) => !existingNames.has(f.name.trim().toLowerCase()));
  if (missing.length === 0) return existingFoods;
  return [...existingFoods, ...missing.map((f) => ({ id: uid(), ...f }))];
}

// Standard USDA macro values for raw produce, per 100g edible portion.
// Whole Foods doesn't publish separate nutrition data for fresh fruits/veggies —
// a banana's macros are the same regardless of where it's purchased.
const PRODUCE_FRUITS = [
  { name: "Apple", calories: 52, protein: 0.3, carbs: 14, fat: 0.2 },
  { name: "Banana", calories: 89, protein: 1.1, carbs: 23, fat: 0.3 },
  { name: "Orange", calories: 47, protein: 0.9, carbs: 12, fat: 0.1 },
  { name: "Strawberries", calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3 },
  { name: "Blueberries", calories: 57, protein: 0.7, carbs: 14.5, fat: 0.3 },
  { name: "Raspberries", calories: 52, protein: 1.2, carbs: 12, fat: 0.7 },
  { name: "Blackberries", calories: 43, protein: 1.4, carbs: 10, fat: 0.5 },
  { name: "Grapes", calories: 69, protein: 0.7, carbs: 18, fat: 0.2 },
  { name: "Pineapple", calories: 50, protein: 0.5, carbs: 13, fat: 0.1 },
  { name: "Mango", calories: 60, protein: 0.8, carbs: 15, fat: 0.4 },
  { name: "Watermelon", calories: 30, protein: 0.6, carbs: 7.6, fat: 0.2 },
  { name: "Cantaloupe", calories: 34, protein: 0.8, carbs: 8, fat: 0.2 },
  { name: "Honeydew Melon", calories: 36, protein: 0.5, carbs: 9, fat: 0.1 },
  { name: "Kiwi", calories: 61, protein: 1.1, carbs: 15, fat: 0.5 },
  { name: "Pear", calories: 57, protein: 0.4, carbs: 15, fat: 0.1 },
  { name: "Peach", calories: 39, protein: 0.9, carbs: 10, fat: 0.3 },
  { name: "Nectarine", calories: 44, protein: 1.1, carbs: 10.6, fat: 0.3 },
  { name: "Plum", calories: 46, protein: 0.7, carbs: 11, fat: 0.3 },
  { name: "Cherries", calories: 63, protein: 1.1, carbs: 16, fat: 0.2 },
  { name: "Pomegranate", calories: 83, protein: 1.7, carbs: 19, fat: 1.2 },
  { name: "Grapefruit", calories: 42, protein: 0.8, carbs: 11, fat: 0.1 },
  { name: "Lemon", calories: 29, protein: 1.1, carbs: 9, fat: 0.3 },
  { name: "Lime", calories: 30, protein: 0.7, carbs: 11, fat: 0.2 },
  { name: "Avocado", calories: 160, protein: 2, carbs: 8.5, fat: 14.7 },
  { name: "Fig (fresh)", calories: 74, protein: 0.8, carbs: 19, fat: 0.3 },
  { name: "Papaya", calories: 43, protein: 0.5, carbs: 11, fat: 0.3 },
  { name: "Apricot", calories: 48, protein: 1.4, carbs: 11, fat: 0.4 },
  { name: "Cranberries (raw)", calories: 46, protein: 0.4, carbs: 12, fat: 0.1 },
].map((f) => ({ ...f, perAmount: 100, perUnit: "g", tags: ["breakfast", "snack"], favorite: false, notes: "" }));

const PRODUCE_VEGGIES = [
  { name: "Broccoli", calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4 },
  { name: "Spinach", calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4 },
  { name: "Kale", calories: 49, protein: 4.3, carbs: 8.8, fat: 0.9 },
  { name: "Carrot", calories: 41, protein: 0.9, carbs: 10, fat: 0.2 },
  { name: "Bell Pepper (red)", calories: 31, protein: 1, carbs: 6, fat: 0.3 },
  { name: "Cucumber", calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1 },
  { name: "Zucchini", calories: 17, protein: 1.2, carbs: 3.1, fat: 0.3 },
  { name: "Tomato", calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2 },
  { name: "Cauliflower", calories: 25, protein: 1.9, carbs: 5, fat: 0.3 },
  { name: "Brussels Sprouts", calories: 43, protein: 3.4, carbs: 9, fat: 0.3 },
  { name: "Asparagus", calories: 20, protein: 2.2, carbs: 3.9, fat: 0.1 },
  { name: "Green Beans", calories: 31, protein: 1.8, carbs: 7, fat: 0.2 },
  { name: "Sweet Potato", calories: 86, protein: 1.6, carbs: 20, fat: 0.1 },
  { name: "Potato", calories: 77, protein: 2, carbs: 17, fat: 0.1 },
  { name: "Butternut Squash", calories: 45, protein: 1, carbs: 12, fat: 0.1 },
  { name: "Mushrooms (white)", calories: 22, protein: 3.1, carbs: 3.3, fat: 0.3 },
  { name: "Onion", calories: 40, protein: 1.1, carbs: 9.3, fat: 0.1 },
  { name: "Garlic", calories: 149, protein: 6.4, carbs: 33, fat: 0.5 },
  { name: "Celery", calories: 16, protein: 0.7, carbs: 3, fat: 0.2 },
  { name: "Romaine Lettuce", calories: 17, protein: 1.2, carbs: 3.3, fat: 0.3 },
  { name: "Cabbage", calories: 25, protein: 1.3, carbs: 5.8, fat: 0.1 },
  { name: "Beets", calories: 43, protein: 1.6, carbs: 10, fat: 0.2 },
  { name: "Corn (sweet)", calories: 86, protein: 3.2, carbs: 19, fat: 1.2 },
  { name: "Peas (green)", calories: 81, protein: 5.4, carbs: 14, fat: 0.4 },
  { name: "Eggplant", calories: 25, protein: 1, carbs: 6, fat: 0.2 },
  { name: "Radish", calories: 16, protein: 0.7, carbs: 3.4, fat: 0.1 },
  { name: "Snap Peas", calories: 42, protein: 2.8, carbs: 7.6, fat: 0.2 },
  { name: "Artichoke", calories: 47, protein: 3.3, carbs: 10.5, fat: 0.2 },
].map((f) => ({ ...f, perAmount: 100, perUnit: "g", tags: ["lunch", "dinner", "snack"], favorite: false, notes: "" }));

const PRODUCE_LIBRARY = [...PRODUCE_FRUITS, ...PRODUCE_VEGGIES];

function mergeAdditionalFoods(existingFoods, additionalList) {
  const existingNames = new Set(existingFoods.map((f) => f.name.trim().toLowerCase()));
  const missing = additionalList.filter((f) => !existingNames.has(f.name.trim().toLowerCase()));
  return {
    merged: missing.length === 0 ? existingFoods : [...existingFoods, ...missing.map((f) => ({ id: uid(), ...f }))],
    addedCount: missing.length,
  };
}

function seedSavedMeals(foods) {
  const byName = (n) => foods.find((f) => f.name === n);
  const eggs = byName("Eggs"), cc = byName("Cottage Cheese"), sausage = byName("Chicken Sausage");
  if (!eggs || !cc || !sausage) return [];
  return [
    {
      id: uid(),
      name: "Usual Breakfast",
      mealTag: "breakfast",
      items: [
        { foodId: eggs.id, amount: 2 },
        { foodId: cc.id, amount: 0.5 },
        { foodId: sausage.id, amount: 3 },
      ],
    },
  ];
}

function suggestChips(food) {
  const unit = (food.perUnit || "").toLowerCase();
  if (unit === "g" || unit === "gram" || unit === "grams") return [50, 100, 150, 200, 300];
  if (unit === "oz") return [1, 2, 4, 6, 8];
  if (unit === "cup" || unit === "cups") return [0.25, 0.33, 0.5, 0.75, 1, 1.5];
  if (["egg", "slice", "piece", "scoop", "serving", "tortilla", "patty", "link", "cookie", "bar"].includes(unit)) {
    return [1, 2, 3, 4, 5, 6];
  }
  return [0.5, 1, 1.5, 2, 3];
}

function fmtAmount(n) {
  if (Number.isInteger(n)) return String(n);
  const asFraction = { 0.25: "1/4", 0.33: "1/3", 0.5: "1/2", 0.75: "3/4" };
  if (asFraction[n]) return asFraction[n];
  return String(Math.round(n * 100) / 100);
}

function round(n) {
  return Math.round(n * 10) / 10;
}

function recipeTotals(recipe, foods) {
  return recipe.items.reduce(
    (t, i) => {
      const food = foods.find((f) => f.id === i.foodId);
      if (!food) return t;
      const mult = i.amount / food.perAmount;
      t.calories += food.calories * mult;
      t.protein += food.protein * mult;
      t.carbs += food.carbs * mult;
      t.fat += food.fat * mult;
      return t;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );
}

/* ---------------------------------- storage layer ---------------------------------- */
// Uses the browser's localStorage so data persists across reloads and code
// deploys once this runs as a normal website. Scoped to one browser on one
// device — it won't sync across your phone/laptop, and clearing site data
// in that browser will erase it.

const STORAGE_PREFIX = "macro-tracker:";

async function storageGetJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key);
    if (raw === null || raw === undefined) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    // Expected for a key that has genuinely never been set — but also
    // fires on a transient read failure for a key that DOES have data.
    // Callers must not treat this the same as "no data" once the app has
    // been initialized before (see the "app-initialized" gating above).
    console.warn(`storage read failed for "${key}"`, e);
    return fallback;
  }
}

async function storageSetJSON(key, value) {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (e) {
    console.error("storage set failed", key, e);
  }
}

/* ---------------------------------- image helper ---------------------------------- */

// Crops to a center square and downsizes to a small JPEG data URL so food
// photos stay lightweight (a few KB each) — storage only accepts text/JSON,
// so every photo lives inline in the food record as a base64 string.
function fileToThumbnailDataURL(file, size = 160, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Could not read image"));
      img.onload = () => {
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ---------------------------------- small UI atoms ---------------------------------- */

function Rule() {
  return <div style={{ height: 1, background: COLORS.line, width: "100%" }} />;
}

function FoodAvatar({ food, size = 34 }) {
  if (food?.photo) {
    return (
      <img
        src={food.photo}
        alt=""
        className="rounded-full object-cover shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  const letter = (food?.name || "?").trim().charAt(0).toUpperCase();
  return (
    <div
      className="rounded-full flex items-center justify-center shrink-0"
      style={{ width: size, height: size, background: COLORS.track }}
    >
      <span style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: size * 0.4, color: COLORS.gray }}>{letter}</span>
    </div>
  );
}

function Eyebrow({ children, className = "" }) {
  return (
    <span
      className={`uppercase ${className}`}
      style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 12.5, letterSpacing: 0.8, color: COLORS.gray }}
    >
      {children}
    </span>
  );
}

function Title({ children, size = 18.5, className = "" }) {
  return (
    <span className={className} style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: size, color: COLORS.ink }}>
      {children}
    </span>
  );
}

function Caption({ children, className = "", style = {} }) {
  return (
    <span className={className} style={{ fontFamily: BODY, fontWeight: 500, fontSize: 14, color: COLORS.gray, ...style }}>
      {children}
    </span>
  );
}

function IconBtn({ onClick, children, ariaLabel }) {
  return (
    <button
      onClick={onClick}
      aria-label={ariaLabel}
      className="w-9 h-9 flex items-center justify-center rounded-full active:bg-white/10 transition-colors"
      style={{ color: COLORS.gray }}
    >
      {children}
    </button>
  );
}

function PrimaryButton({ children, onClick, className = "" }) {
  return (
    <button
      onClick={onClick}
      className={`w-full py-3.5 rounded-2xl flex items-center justify-center gap-2 active:scale-[0.98] transition-transform ${className}`}
      style={{ background: COLORS.ink, color: COLORS.onInk, fontFamily: BODY, fontWeight: 600, fontSize: 16.5 }}
    >
      {children}
    </button>
  );
}

function OutlineButton({ children, onClick, active, className = "" }) {
  return (
    <button
      onClick={onClick}
      className={`px-3.5 py-2 rounded-full active:scale-95 transition-colors ${className}`}
      style={{
        background: active ? COLORS.ink : COLORS.track,
        color: active ? COLORS.onInk : COLORS.ink,
        fontFamily: BODY, fontWeight: 500, fontSize: 15,
      }}
    >
      {children}
    </button>

  );
}

function Card({ children, className = "", style = {} }) {
  return (
    <div className={`rounded-[28px] ${className}`} style={{ background: COLORS.panel, boxShadow: SHADOW, ...style }}>
      {children}
    </div>
  );
}

function MacroRow({ label, current, goal }) {
  const pct = goal > 0 ? Math.min(100, (current / goal) * 100) : 0;
  const remaining = Math.max(0, round(goal - current));
  return (
    <div className="mb-4 last:mb-0">
      <div className="flex items-baseline justify-between mb-1.5">
        <Title size={16}>{label}</Title>
        <span style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 17.5, color: COLORS.ink }}>
          {round(current)}g <span style={{ fontFamily: BODY, fontWeight: 400, fontSize: 14, color: COLORS.gray }}>/ {goal}g</span>
        </span>
      </div>
      <div className="h-2 w-full rounded-full overflow-hidden" style={{ background: COLORS.track }}>
        <div style={{ width: `${pct}%`, height: "100%", background: COLORS.accent, transition: "width 0.5s ease" }} />
      </div>
      <Caption className="block mt-1.5">{remaining}g remaining</Caption>
    </div>
  );
}

/* ---------------------------------- Meal slot picker (for logging a saved meal) ---------------------------------- */

function MealSlotPicker({ recipe, onClose, onPick }) {
  if (!recipe) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ fontFamily: BODY }}>
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-t-[28px]" style={{ background: COLORS.panel, boxShadow: "0 -8px 30px rgba(17,18,20,0.14)" }}>
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <div className="w-9" />
          <Title size={18.5}>Log &ldquo;{recipe.name}&rdquo; to</Title>
          <IconBtn ariaLabel="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>
        <div className="grid grid-cols-2 gap-2.5 px-5 pb-6">
          {MEALS.map((m) => (
            <button
              key={m.key}
              onClick={() => onPick(m.key)}
              className="py-4 px-4 text-left rounded-2xl active:scale-[0.97] transition-transform"
              style={{ background: COLORS.track }}
            >
              <Title size={16.5}>{m.label}</Title>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- Add Food Sheet ---------------------------------- */

function AddFoodSheet({ open, onClose, foods, defaultMeal, presetFood, onConfirm }) {
  const [step, setStep] = useState("meal");
  const [meal, setMeal] = useState(defaultMeal || null);
  const [food, setFood] = useState(presetFood || null);
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState("all");
  const [amount, setAmount] = useState(1);
  const [customAmount, setCustomAmount] = useState("");

  useEffect(() => {
    if (open) {
      setMeal(defaultMeal || null);
      setFood(presetFood || null);
      setQuery("");
      setTagFilter("all");
      if (presetFood) {
        setAmount(presetFood.perAmount);
        setStep(defaultMeal ? "serving" : "meal");
      } else {
        setAmount(1);
        setStep("meal");
      }
      setCustomAmount("");
    }
  }, [open, defaultMeal, presetFood]);

  const filteredFoods = useMemo(() => {
    let list = [...foods];
    if (tagFilter !== "all") list = list.filter((f) => f.tags.includes(tagFilter));
    if (query.trim()) list = list.filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()));
    list.sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [foods, tagFilter, query]);

  if (!open) return null;

  const chips = food ? suggestChips(food) : [];
  const multiplier = food ? amount / food.perAmount : 0;
  const preview = food
    ? {
        calories: Math.round(food.calories * multiplier),
        protein: round(food.protein * multiplier),
        carbs: round(food.carbs * multiplier),
        fat: round(food.fat * multiplier),
      }
    : null;

  function chooseMeal(m) {
    setMeal(m);
    setStep(food ? "serving" : "food");
  }

  function chooseFood(f) {
    setFood(f);
    setAmount(f.perAmount);
    setCustomAmount("");
    setStep("serving");
  }

  function confirm() {
    if (!meal || !food) return;
    const finalAmount = customAmount !== "" ? parseFloat(customAmount) : amount;
    if (!finalAmount || finalAmount <= 0) return;
    const mult = finalAmount / food.perAmount;
    const entry = {
      id: uid(),
      foodId: food.id,
      foodName: food.name,
      amount: finalAmount,
      unit: food.perUnit,
      calories: Math.round(food.calories * mult),
      protein: round(food.protein * mult),
      carbs: round(food.carbs * mult),
      fat: round(food.fat * mult),
    };
    onConfirm(meal, entry);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ fontFamily: BODY }}>
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div
        className="relative w-full max-w-md flex flex-col rounded-t-[28px]"
        style={{ background: COLORS.panel, maxHeight: "88vh", boxShadow: "0 -8px 30px rgba(17,18,20,0.14)" }}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          {step !== "meal" ? (
            <IconBtn ariaLabel="Back" onClick={() => setStep(step === "serving" ? (presetFood ? "meal" : "food") : "meal")}>
              <ArrowLeft size={18} />
            </IconBtn>
          ) : <div className="w-9" />}
          <Title size={18.5}>
            {step === "meal" && "Add to meal"}
            {step === "food" && "Choose food"}
            {step === "serving" && "How much?"}
          </Title>
          <IconBtn ariaLabel="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>

        <div className="overflow-y-auto px-5 pb-6">
          {step === "meal" && (
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              {MEALS.map((m) => (
                <button
                  key={m.key}
                  onClick={() => chooseMeal(m.key)}
                  className="py-5 px-4 text-left rounded-2xl active:scale-[0.97] transition-transform"
                  style={{ background: COLORS.track }}
                >
                  <Title size={17.5}>{m.label}</Title>
                </button>
              ))}
            </div>
          )}

          {step === "food" && (
            <div className="pt-1">
              <div className="flex items-center gap-2 rounded-2xl px-4 py-3 mb-3" style={{ background: COLORS.track }}>
                <Search size={16} color={COLORS.gray} />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search foods"
                  className="bg-transparent outline-none w-full text-[17.5px]"
                  style={{ color: COLORS.ink }}
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-3">
                {["all", ...MEALS.map((m) => m.key)].map((t) => (
                  <OutlineButton key={t} active={tagFilter === t} onClick={() => setTagFilter(t)}>
                    {t === "all" ? "All" : MEALS.find((m) => m.key === t).label}
                  </OutlineButton>
                ))}
              </div>
              <Card>
                {filteredFoods.length === 0 && (
                  <div className="text-center py-10 text-[15px]" style={{ color: COLORS.gray }}>
                    No foods match. Add one from the Library.
                  </div>
                )}
                {filteredFoods.map((f, i) => (
                  <button
                    key={f.id}
                    onClick={() => chooseFood(f)}
                    className="flex items-center justify-between px-4 py-3.5 active:bg-white/[0.04] transition-colors text-left w-full"
                    style={{ borderTop: i > 0 ? `1px solid ${COLORS.line}` : "none" }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FoodAvatar food={f} size={30} />
                      {f.favorite && <Star size={12} fill={COLORS.ink} color={COLORS.ink} />}
                      <span className="truncate" style={{ color: COLORS.ink, fontSize: 17.5 }}>{f.name}</span>
                    </div>
                    <span className="text-[14px] shrink-0 pl-2" style={{ color: COLORS.gray }}>
                      {f.calories} cal / {fmtAmount(f.perAmount)} {f.perUnit}
                    </span>
                  </button>
                ))}
              </Card>
            </div>
          )}

          {step === "serving" && food && (
            <div className="pt-1">
              <Title size={22}>{food.name}</Title>
              <Caption className="block mt-1 mb-4">{food.calories} cal per {fmtAmount(food.perAmount)} {food.perUnit}</Caption>

              <Eyebrow>Amount ({food.perUnit})</Eyebrow>
              <div className="flex gap-1.5 flex-wrap mt-2 mb-3">
                {chips.map((c) => (
                  <OutlineButton key={c} active={customAmount === "" && amount === c} onClick={() => { setAmount(c); setCustomAmount(""); }}>
                    {fmtAmount(c)} {food.perUnit}
                  </OutlineButton>
                ))}
              </div>
              <input
                type="number"
                inputMode="decimal"
                placeholder={`Custom amount in ${food.perUnit}`}
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="w-full rounded-2xl px-4 py-3 outline-none text-[17.5px] mb-5"
                style={{ background: COLORS.track, color: COLORS.ink }}
              />

              <Card className="mb-5">
                <div className="flex justify-between items-center px-4 py-3.5">
                  <Eyebrow>Preview</Eyebrow>
                  <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 25.5, color: COLORS.ink }}>{preview.calories} cal</span>
                </div>
                <Rule />
                <div className="flex">
                  {[
                    ["Protein", preview.protein], ["Carbs", preview.carbs], ["Fat", preview.fat],
                  ].map(([label, val], i) => (
                    <div key={label} className="flex-1 px-3 py-3 text-center" style={{ borderLeft: i > 0 ? `1px solid ${COLORS.line}` : "none" }}>
                      <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 17.5, color: COLORS.ink }}>{val}g</div>
                      <Caption>{label}</Caption>
                    </div>
                  ))}
                </div>
              </Card>

              <PrimaryButton onClick={confirm}>
                <Check size={16} /> Add to {MEALS.find((m) => m.key === meal)?.label}
              </PrimaryButton>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- Food Edit Form ---------------------------------- */

function FoodEditSheet({ open, onClose, initial, onSave, onDelete }) {
  const isEdit = !!initial;
  const [name, setName] = useState("");
  const [perAmount, setPerAmount] = useState(1);
  const [perUnit, setPerUnit] = useState("serving");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [tags, setTags] = useState([]);
  const [favorite, setFavorite] = useState(false);
  const [notes, setNotes] = useState("");
  const [photo, setPhoto] = useState(null);
  const [photoError, setPhotoError] = useState("");
  const fileInputRef = React.useRef(null);

  useEffect(() => {
    if (open) {
      setName(initial?.name || "");
      setPerAmount(initial?.perAmount ?? 1);
      setPerUnit(initial?.perUnit || "serving");
      setCalories(initial?.calories ?? "");
      setProtein(initial?.protein ?? "");
      setCarbs(initial?.carbs ?? "");
      setFat(initial?.fat ?? "");
      setTags(initial?.tags || []);
      setFavorite(initial?.favorite || false);
      setNotes(initial?.notes || "");
      setPhoto(initial?.photo || null);
      setPhotoError("");
    }
  }, [open, initial]);

  if (!open) return null;

  function toggleTag(t) {
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  }

  async function handlePhotoPick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setPhotoError("");
      const dataUrl = await fileToThumbnailDataURL(file);
      setPhoto(dataUrl);
    } catch (err) {
      setPhotoError("Couldn't load that photo — try a different one.");
    }
  }

  function save() {
    if (!name.trim()) return;
    const food = {
      id: initial?.id || uid(),
      name: name.trim(),
      perAmount: parseFloat(perAmount) || 1,
      perUnit: perUnit.trim() || "serving",
      calories: parseFloat(calories) || 0,
      protein: parseFloat(protein) || 0,
      carbs: parseFloat(carbs) || 0,
      fat: parseFloat(fat) || 0,
      tags,
      favorite,
      notes,
      photo: photo || null,
    };
    onSave(food);
    onClose();
  }

  const inputStyle = { background: COLORS.track, color: COLORS.ink };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ fontFamily: BODY }}>
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div className="relative w-full max-w-md flex flex-col rounded-t-[28px]" style={{ background: COLORS.panel, maxHeight: "92vh", boxShadow: "0 -8px 30px rgba(17,18,20,0.14)" }}>
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          <div className="w-9" />
          <Title size={18.5}>{isEdit ? "Edit food" : "New food"}</Title>
          <IconBtn ariaLabel="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>
        <div className="overflow-y-auto px-5 pb-8 flex flex-col gap-4 pt-1">
          <div className="flex flex-col items-center gap-2 pt-1 pb-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoPick}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="relative rounded-full active:scale-95 transition-transform"
              aria-label={photo ? "Change photo" : "Add photo"}
            >
              {photo ? (
                <img src={photo} alt="" className="rounded-full object-cover" style={{ width: 76, height: 76 }} />
              ) : (
                <div
                  className="rounded-full flex items-center justify-center"
                  style={{ width: 76, height: 76, background: COLORS.track }}
                >
                  <ImagePlus size={22} color={COLORS.gray} />
                </div>
              )}
              <div
                className="absolute -bottom-0.5 -right-0.5 rounded-full flex items-center justify-center"
                style={{ width: 26, height: 26, background: COLORS.ink, border: `2px solid ${COLORS.panel}` }}
              >
                <Camera size={12} color={COLORS.onInk} />
              </div>
            </button>
            <button onClick={() => fileInputRef.current?.click()} className="text-[14.5px]" style={{ color: COLORS.gray, fontFamily: BODY, fontWeight: 500 }}>
              {photo ? "Change photo" : "Add photo"}
            </button>
            {photo && (
              <button onClick={() => setPhoto(null)} className="text-[14px]" style={{ color: COLORS.gray, fontFamily: BODY }}>
                Remove
              </button>
            )}
            {photoError && <Caption className="block" style={{ color: "#D97757" }}>{photoError}</Caption>}
          </div>

          <div>
            <Eyebrow>Food name</Eyebrow>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Chicken Breast"
              className="w-full rounded-2xl px-4 py-3 outline-none text-[17.5px] mt-2" style={inputStyle} />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <Eyebrow>Serving amount</Eyebrow>
              <input type="number" inputMode="decimal" value={perAmount} onChange={(e) => setPerAmount(e.target.value)}
                className="w-full rounded-2xl px-4 py-3 outline-none text-[17.5px] mt-2" style={inputStyle} />
            </div>
            <div className="flex-1">
              <Eyebrow>Unit</Eyebrow>
              <input value={perUnit} onChange={(e) => setPerUnit(e.target.value)} placeholder="g, oz, cup, egg..."
                className="w-full rounded-2xl px-4 py-3 outline-none text-[17.5px] mt-2" style={inputStyle} />
            </div>
          </div>
          <div className="flex gap-1.5 flex-wrap -mt-2">
            {UNIT_QUICK_PICKS.map((u) => (
              <OutlineButton key={u} active={perUnit === u} onClick={() => setPerUnit(u)}>{u}</OutlineButton>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              ["Calories", calories, setCalories],
              ["Protein (g)", protein, setProtein],
              ["Carbs (g)", carbs, setCarbs],
              ["Fat (g)", fat, setFat],
            ].map(([label, val, setter]) => (
              <div key={label} className="rounded-2xl px-4 py-3" style={{ background: COLORS.track }}>
                <Eyebrow>{label}</Eyebrow>
                <input type="number" inputMode="decimal" value={val} onChange={(e) => setter(e.target.value)}
                  className="w-full outline-none text-[19.5px] mt-1 bg-transparent" style={{ fontFamily: HEAVY, fontWeight: 600, color: COLORS.ink }} />
              </div>
            ))}
          </div>

          <div>
            <Eyebrow>Meal tags</Eyebrow>
            <div className="flex gap-1.5 flex-wrap mt-2">
              {MEALS.map((m) => (
                <OutlineButton key={m.key} active={tags.includes(m.key)} onClick={() => toggleTag(m.key)}>
                  {m.label}
                </OutlineButton>
              ))}
            </div>
          </div>

          <button onClick={() => setFavorite((f) => !f)} className="flex items-center gap-2 rounded-2xl px-4 py-3 w-fit"
            style={{ background: COLORS.track }}>
            <Star size={16} fill={favorite ? COLORS.ink : "none"} color={COLORS.ink} />
            <span className="text-[15.5px]" style={{ color: COLORS.ink, fontFamily: BODY, fontWeight: 500 }}>
              {favorite ? "Favorited" : "Add to favorites"}
            </span>
          </button>

          <div>
            <Eyebrow>Notes (optional)</Eyebrow>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
              className="w-full rounded-2xl px-4 py-3 outline-none text-[17.5px] mt-2 resize-none" style={inputStyle} />
          </div>

          <PrimaryButton onClick={save} className="mt-1">{isEdit ? "Save changes" : "Create food"}</PrimaryButton>

          {isEdit && (
            <button
              onClick={() => { onDelete(initial.id); onClose(); }}
              className="w-full py-3 flex items-center justify-center gap-2 text-[15.5px] rounded-2xl"
              style={{ color: COLORS.ink, background: COLORS.track, fontFamily: BODY, fontWeight: 500 }}
            >
              <Trash2 size={15} /> Delete food
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- Saved Meal (recipe) Sheet ---------------------------------- */

function SavedMealSheet({ open, onClose, initial, foods, onSave, onDelete }) {
  const isEdit = !!initial;
  const [name, setName] = useState("");
  const [mealTag, setMealTag] = useState(null);
  const [items, setItems] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");

  useEffect(() => {
    if (open) {
      setName(initial?.name || "");
      setMealTag(initial?.mealTag || null);
      setItems(initial?.items?.map((it) => ({ id: uid(), foodId: it.foodId, amount: it.amount })) || []);
      setPickerOpen(false);
      setPickerQuery("");
    }
  }, [open, initial]);

  if (!open) return null;

  function addItem(food) {
    setItems((prev) => [...prev, { id: uid(), foodId: food.id, amount: food.perAmount }]);
    setPickerOpen(false);
    setPickerQuery("");
  }
  function removeItem(id) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }
  function updateAmount(id, amount) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, amount } : i)));
  }

  const resolvedItems = items.map((i) => ({ ...i, food: foods.find((f) => f.id === i.foodId) })).filter((i) => i.food);

  const totals = resolvedItems.reduce(
    (t, i) => {
      const mult = (parseFloat(i.amount) || 0) / i.food.perAmount;
      t.calories += i.food.calories * mult;
      t.protein += i.food.protein * mult;
      t.carbs += i.food.carbs * mult;
      t.fat += i.food.fat * mult;
      return t;
    },
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const availableFoods = foods
    .filter((f) => !items.some((i) => i.foodId === f.id))
    .filter((f) => !pickerQuery.trim() || f.name.toLowerCase().includes(pickerQuery.trim().toLowerCase()))
    .sort((a, b) => (a.favorite !== b.favorite ? (a.favorite ? -1 : 1) : a.name.localeCompare(b.name)));

  function save() {
    if (!name.trim() || resolvedItems.length === 0) return;
    const recipe = {
      id: initial?.id || uid(),
      name: name.trim(),
      mealTag,
      items: resolvedItems.map((i) => ({ foodId: i.foodId, amount: parseFloat(i.amount) || 0 })),
    };
    onSave(recipe);
    onClose();
  }

  const inputStyle = { background: COLORS.track, color: COLORS.ink };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ fontFamily: BODY }}>
      <div className="absolute inset-0 bg-black/35" onClick={onClose} />
      <div className="relative w-full max-w-md flex flex-col rounded-t-[28px]" style={{ background: COLORS.panel, maxHeight: "92vh", boxShadow: "0 -8px 30px rgba(17,18,20,0.14)" }}>
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          {pickerOpen ? (
            <IconBtn ariaLabel="Back" onClick={() => setPickerOpen(false)}><ArrowLeft size={18} /></IconBtn>
          ) : <div className="w-9" />}
          <Title size={18.5}>{pickerOpen ? "Add ingredient" : isEdit ? "Edit meal" : "New meal"}</Title>
          <IconBtn ariaLabel="Close" onClick={onClose}><X size={18} /></IconBtn>
        </div>

        {pickerOpen ? (
          <div className="overflow-y-auto px-5 pb-6 pt-1">
            <div className="flex items-center gap-2 rounded-2xl px-4 py-3 mb-3" style={{ background: COLORS.track }}>
              <Search size={16} color={COLORS.gray} />
              <input
                autoFocus
                value={pickerQuery}
                onChange={(e) => setPickerQuery(e.target.value)}
                placeholder="Search foods"
                className="bg-transparent outline-none w-full text-[17.5px]"
                style={{ color: COLORS.ink }}
              />
            </div>
            <Card>
              {availableFoods.map((f, i) => (
                <button
                  key={f.id}
                  onClick={() => addItem(f)}
                  className="flex items-center justify-between px-4 py-3.5 w-full active:bg-white/[0.04] transition-colors text-left"
                  style={{ borderTop: i > 0 ? `1px solid ${COLORS.line}` : "none" }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FoodAvatar food={f} size={30} />
                    {f.favorite && <Star size={12} fill={COLORS.ink} color={COLORS.ink} />}
                    <span className="truncate" style={{ color: COLORS.ink, fontSize: 17.5 }}>{f.name}</span>
                  </div>
                  <span className="text-[14px] shrink-0 pl-2" style={{ color: COLORS.gray }}>
                    {f.calories} cal / {fmtAmount(f.perAmount)} {f.perUnit}
                  </span>
                </button>
              ))}
              {availableFoods.length === 0 && (
                <div className="text-center py-8 text-[15px]" style={{ color: COLORS.gray }}>No more foods to add.</div>
              )}
            </Card>
          </div>
        ) : (
          <div className="overflow-y-auto px-5 pb-8 flex flex-col gap-4 pt-1">
            <div>
              <Eyebrow>Meal name</Eyebrow>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Breakfast Bowl"
                className="w-full rounded-2xl px-4 py-3 outline-none text-[17.5px] mt-2" style={inputStyle} />
            </div>

            <div>
              <Eyebrow>Logs to</Eyebrow>
              <div className="flex gap-1.5 flex-wrap mt-2">
                <OutlineButton active={mealTag === null} onClick={() => setMealTag(null)}>Ask each time</OutlineButton>
                {MEALS.map((m) => (
                  <OutlineButton key={m.key} active={mealTag === m.key} onClick={() => setMealTag(m.key)}>
                    {m.label}
                  </OutlineButton>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <Eyebrow>Ingredients</Eyebrow>
                <button onClick={() => setPickerOpen(true)} className="flex items-center gap-1 text-[15px]"
                  style={{ color: COLORS.ink, fontFamily: BODY, fontWeight: 600 }}>
                  <Plus size={14} /> Add
                </button>
              </div>
              {resolvedItems.length === 0 && (
                <div className="text-center py-8 text-[15px] rounded-2xl" style={{ color: COLORS.gray, background: COLORS.track }}>
                  No ingredients yet.
                </div>
              )}
              {resolvedItems.length > 0 && (
                <Card>
                  {resolvedItems.map((i, idx) => (
                    <div key={i.id} className="flex items-center justify-between px-4 py-3"
                      style={{ borderTop: idx > 0 ? `1px solid ${COLORS.line}` : "none" }}>
                      <div className="min-w-0 pr-2 flex-1 flex items-center gap-2.5">
                        <FoodAvatar food={i.food} size={28} />
                        <div className="text-[16px] truncate" style={{ color: COLORS.ink }}>{i.food.name}</div>
                      </div>
                      <input
                        type="number" inputMode="decimal" value={i.amount}
                        onChange={(e) => updateAmount(i.id, e.target.value)}
                        className="w-14 text-right bg-transparent outline-none text-[16px] mr-1.5"
                        style={{ fontFamily: HEAVY, fontWeight: 600, color: COLORS.ink, borderBottom: `1px solid ${COLORS.line}` }}
                      />
                      <Caption className="mr-2">{i.food.perUnit}</Caption>
                      <IconBtn ariaLabel="Remove" onClick={() => removeItem(i.id)}><X size={14} /></IconBtn>
                    </div>
                  ))}
                </Card>
              )}
            </div>

            {resolvedItems.length > 0 && (
              <Card>
                <div className="flex justify-between items-center px-4 py-3.5">
                  <Eyebrow>Total</Eyebrow>
                  <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 23, color: COLORS.ink }}>{Math.round(totals.calories)} cal</span>
                </div>
                <Rule />
                <div className="flex">
                  {[["Protein", totals.protein], ["Carbs", totals.carbs], ["Fat", totals.fat]].map(([label, val], i) => (
                    <div key={label} className="flex-1 px-3 py-3 text-center" style={{ borderLeft: i > 0 ? `1px solid ${COLORS.line}` : "none" }}>
                      <div style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 17.5, color: COLORS.ink }}>{round(val)}g</div>
                      <Caption>{label}</Caption>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            <PrimaryButton onClick={save} className="mt-1">{isEdit ? "Save changes" : "Create meal"}</PrimaryButton>

            {isEdit && (
              <button
                onClick={() => { onDelete(initial.id); onClose(); }}
                className="w-full py-3 flex items-center justify-center gap-2 text-[15.5px] rounded-2xl"
                style={{ color: COLORS.ink, background: COLORS.track, fontFamily: BODY, fontWeight: 500 }}
              >
                <Trash2 size={15} /> Delete meal
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------- Dashboard ---------------------------------- */

function Dashboard({ currentDate, setCurrentDate, totals, goals, meals, savedMeals, onMealTap, onEditEntry, onDeleteEntry, onDuplicateEntry }) {
  const today = new Date();
  const isToday = isSameDay(currentDate, today);
  const caloriesRemaining = Math.max(0, Math.round(goals.calories - totals.calories));

  function shiftDay(delta) {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + delta);
    if (d > today) return;
    setCurrentDate(d);
  }

  const hasAnyEntries = MEALS.some((m) => (meals[m.key] || []).length > 0);
  const sortedSavedMeals = [...savedMeals].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="px-4 pt-4 pb-28">
      <div className="flex items-center justify-between mb-3 px-1">
        <IconBtn ariaLabel="Previous day" onClick={() => shiftDay(-1)}><ChevronLeft size={20} /></IconBtn>
        <Title size={17.5}>{formatHeading(currentDate)}</Title>
        <IconBtn ariaLabel="Next day" onClick={() => shiftDay(1)}>
          <ChevronRight size={20} color={isToday ? COLORS.faint : COLORS.gray} />
        </IconBtn>
      </div>

      <div
        className="rounded-[14px] px-5 pt-4 pb-3 mb-5"
        style={{ background: COLORS.panel, border: `2.5px solid ${COLORS.ink}`, boxShadow: SHADOW }}
      >
        <div className="flex items-baseline justify-between">
          <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 25, color: COLORS.ink, letterSpacing: 0.3 }}>
            Nutrition Facts
          </span>
          <Caption>{isToday ? "Today" : formatHeading(currentDate)}</Caption>
        </div>
        <div style={{ height: 7, background: COLORS.ink, margin: "9px 0 7px" }} />

        <div className="flex items-end justify-between">
          <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 20, color: COLORS.ink }}>Calories</span>
          <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 50.5, color: COLORS.ink, lineHeight: 1 }}>
            {Math.round(totals.calories)}
          </span>
        </div>
        <div className="flex justify-between mb-1">
          <Caption>Goal {goals.calories} kcal</Caption>
          <Caption>{caloriesRemaining} kcal left</Caption>
        </div>
        <div style={{ height: 4, background: COLORS.ink, margin: "6px 0 9px" }} />

        <div className="flex justify-between mb-2">
          <span className="uppercase" style={{ fontFamily: BODY, fontWeight: 700, fontSize: 11.5, letterSpacing: 0.6, color: COLORS.gray }}>
            Nutrient
          </span>
          <span className="uppercase" style={{ fontFamily: BODY, fontWeight: 700, fontSize: 11.5, letterSpacing: 0.6, color: COLORS.gray }}>
            % of goal
          </span>
        </div>
        <div style={{ height: 1.5, background: COLORS.ink, opacity: 0.25 }} />

        {[
          ["Protein", totals.protein, goals.protein],
          ["Carbohydrates", totals.carbs, goals.carbs],
          ["Fat", totals.fat, goals.fat],
        ].map(([label, current, goal]) => {
          const pct = goal > 0 ? Math.round((current / goal) * 100) : 0;
          const barPct = Math.min(100, pct);
          return (
            <div key={label}>
              <div className="flex items-baseline justify-between pt-2.5">
                <span style={{ fontFamily: BODY, fontWeight: 700, fontSize: 16, color: COLORS.ink }}>
                  {label}{" "}
                  <span style={{ fontWeight: 500, fontSize: 14, color: COLORS.gray }}>{round(current)}g / {goal}g</span>
                </span>
                <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 17, color: COLORS.accent }}>
                  {pct}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden mt-1.5 mb-2.5" style={{ background: COLORS.track }}>
                <div style={{ width: `${barPct}%`, height: "100%", background: COLORS.accent, transition: "width 0.5s ease" }} />
              </div>
              <div style={{ height: 1, background: COLORS.line }} />
            </div>
          );
        })}

        <Caption className="block pt-3 pb-0.5">
          % of goal reflects how much of today's target each nutrient makes up.
        </Caption>
      </div>

      {sortedSavedMeals.length > 0 && (
        <div className="mt-5">
          <Eyebrow className="mb-2 block">Meals</Eyebrow>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {sortedSavedMeals.map((r) => (
              <button
                key={r.id}
                onClick={() => onMealTap(r)}
                className="shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-full active:scale-95 transition-transform"
                style={{ background: COLORS.panel, boxShadow: SHADOW_SM }}
              >
                <UtensilsCrossed size={13} color={COLORS.ink} />
                <span className="text-[15px] whitespace-nowrap" style={{ color: COLORS.ink, fontFamily: BODY, fontWeight: 500 }}>
                  {r.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {!hasAnyEntries && (
        <div className="text-center py-10">
          <Title size={17.5}>Nothing logged yet</Title>
          <Caption className="block mt-1">Tap + or a saved meal to get started</Caption>
        </div>
      )}
      {MEALS.map((m) => {
        const items = meals[m.key] || [];
        if (items.length === 0) return null;
        return (
          <div key={m.key} className="mt-5">
            <Eyebrow className="mb-2 block">{m.label}</Eyebrow>
            <Card>
              {items.map((entry, i) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-4 py-3.5"
                  style={{ borderTop: i > 0 ? `1px solid ${COLORS.line}` : "none" }}
                >
                  <button className="min-w-0 pr-2 text-left flex-1" onClick={() => onEditEntry(m.key, entry)}>
                    <div className="text-[16.5px] truncate" style={{ color: COLORS.ink }}>{entry.foodName}</div>
                    <Caption>{fmtAmount(entry.amount)} {entry.unit}</Caption>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <span style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 16, color: COLORS.ink, marginRight: 4 }}>{entry.calories}</span>
                    <IconBtn ariaLabel="Duplicate" onClick={() => onDuplicateEntry(m.key, entry)}><Copy size={14} /></IconBtn>
                    <IconBtn ariaLabel="Delete" onClick={() => onDeleteEntry(m.key, entry.id)}><Trash2 size={14} /></IconBtn>
                  </div>
                </div>
              ))}
            </Card>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------------------------- Library ---------------------------------- */

function LibraryView({ foods, onNew, onEdit, onToggleFavorite, onImportProduce, embedded = false }) {
  const [query, setQuery] = useState("");
  const list = useMemo(() => {
    let l = [...foods];
    if (query.trim()) l = l.filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()));
    l.sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return l;
  }, [foods, query]);

  return (
    <div className={embedded ? "px-4 pb-28" : "px-4 pt-4 pb-28"}>
      {!embedded && <Title size={25.5} className="block mb-4">Food Library</Title>}
      <div className="flex items-center gap-2 rounded-2xl px-4 py-3 mb-3" style={{ background: COLORS.track }}>
        <Search size={16} color={COLORS.gray} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your foods"
          className="bg-transparent outline-none w-full text-[17.5px]" style={{ color: COLORS.ink }} />
      </div>

      <PrimaryButton onClick={onNew} className="mb-2.5">
        <Plus size={16} /> New food
      </PrimaryButton>
      {onImportProduce && (
        <button
          onClick={onImportProduce}
          className="w-full py-3 rounded-2xl flex items-center justify-center gap-2 mb-5 active:scale-[0.98] transition-transform"
          style={{ background: COLORS.track, color: COLORS.ink, fontFamily: BODY, fontWeight: 600, fontSize: 15.5 }}
        >
          <Leaf size={15} /> Import fruits &amp; veggies
        </button>
      )}

      <Card>
        {list.map((f, i) => (
          <div key={f.id} className="flex items-center justify-between px-4 py-3.5"
            style={{ borderTop: i > 0 ? `1px solid ${COLORS.line}` : "none" }}>
            <button className="flex items-center gap-3 min-w-0 text-left flex-1" onClick={() => onEdit(f)}>
              <FoodAvatar food={f} size={38} />
              <div className="min-w-0">
                <div className="text-[16.5px] truncate" style={{ color: COLORS.ink }}>{f.name}</div>
                <Caption>{f.calories} cal &middot; {fmtAmount(f.perAmount)} {f.perUnit} &middot; P{f.protein} C{f.carbs} F{f.fat}</Caption>
              </div>
            </button>
            <div className="flex items-center gap-0.5 shrink-0">
              <IconBtn ariaLabel="Favorite" onClick={() => onToggleFavorite(f.id)}>
                <Star size={16} fill={f.favorite ? COLORS.ink : "none"} color={COLORS.ink} />
              </IconBtn>
            </div>
          </div>
        ))}
        {list.length === 0 && (
          <div className="text-center py-10 text-[15px]" style={{ color: COLORS.gray }}>No foods yet.</div>
        )}
      </Card>
    </div>
  );
}

/* ---------------------------------- Meals (saved recipes) ---------------------------------- */

function MealsLibraryView({ savedMeals, foods, onNew, onEdit, onLogTap, embedded = false }) {
  const list = [...savedMeals].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className={embedded ? "px-4 pb-28" : "px-4 pt-4 pb-28"}>
      {!embedded && (
        <>
          <Title size={25.5} className="block mb-1">Meals</Title>
          <Caption className="block mb-4">Save ingredient combos to log a full meal in one tap.</Caption>
        </>
      )}

      <PrimaryButton onClick={onNew} className="mb-5">
        <Plus size={16} /> New meal
      </PrimaryButton>

      <Card>
        {list.map((r, i) => {
          const t = recipeTotals(r, foods);
          const tagLabel = r.mealTag ? MEALS.find((m) => m.key === r.mealTag)?.label : null;
          return (
            <div key={r.id} className="flex items-center justify-between px-4 py-3.5"
              style={{ borderTop: i > 0 ? `1px solid ${COLORS.line}` : "none" }}>
              <button className="min-w-0 text-left flex-1" onClick={() => onEdit(r)}>
                <div className="text-[16.5px]" style={{ color: COLORS.ink }}>{r.name}</div>
                <Caption>
                  {Math.round(t.calories)} cal &middot; {r.items.length} ingredient{r.items.length === 1 ? "" : "s"}
                  {tagLabel ? ` \u00b7 logs to ${tagLabel}` : ""}
                </Caption>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <OutlineButton onClick={() => onLogTap(r)}>Log</OutlineButton>
              </div>
            </div>
          );
        })}
        {list.length === 0 && (
          <div className="text-center py-10 text-[15px]" style={{ color: COLORS.gray }}>
            No meals yet. Build one from your food library.
          </div>
        )}
      </Card>
    </div>
  );
}

/* ---------------------------------- History ---------------------------------- */

function HistoryStatCard({ title, stats, goals }) {
  const maxCal = Math.max(goals.calories, ...stats.daily.map((d) => d.calories), 1);
  return (
    <Card className="p-5 mb-5">
      <Eyebrow className="mb-3 block">{title}</Eyebrow>

      {stats.daily.length > 1 && (
        <>
          <div className="flex items-end justify-between gap-2 mb-4" style={{ height: 64 }}>
            {stats.daily.map((d) => {
              const h = d.calories > 0 ? Math.max(6, (d.calories / maxCal) * 64) : 4;
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center justify-end h-full">
                  <div className="w-full rounded-full" style={{ height: h, maxWidth: 14, background: d.calories > 0 ? COLORS.ink : COLORS.track, margin: "0 auto" }} />
                  <Caption className="mt-1.5">{d.label}</Caption>
                </div>
              );
            })}
          </div>
          <Rule />
        </>
      )}

      <div className={stats.daily.length > 1 ? "pt-4" : ""}>
        <div className="flex items-end justify-between mb-1">
          <Title size={16}>Avg calories</Title>
          <span style={{ fontFamily: HEAVY, fontWeight: 700, fontSize: 34.5, color: COLORS.ink, lineHeight: 1 }}>
            {Math.round(stats.avg.calories)}
          </span>
        </div>
        <Caption className="block mb-4">
          Goal {goals.calories} kcal &middot; logged {stats.loggedDays} of {stats.totalDays} days
        </Caption>
        <MacroRow label="Protein" current={stats.avg.protein} goal={goals.protein} />
        <MacroRow label="Carbohydrates" current={stats.avg.carbs} goal={goals.carbs} />
        <MacroRow label="Fat" current={stats.avg.fat} goal={goals.fat} />
      </div>
    </Card>
  );
}

function HistoryView({ weeklyStats, monthlyStats, goals, loading }) {
  return (
    <div className="px-4 pt-4 pb-28">
      <Title size={25.5} className="block mb-1">History</Title>
      <Caption className="block mb-4">Averages are based on the days you actually logged food.</Caption>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="animate-spin" color={COLORS.gray} size={20} />
        </div>
      ) : (
        <>
          <HistoryStatCard title="This week" stats={weeklyStats} goals={goals} />
          <HistoryStatCard title="This month" stats={monthlyStats} goals={goals} />
        </>
      )}
    </div>
  );
}

/* ---------------------------------- Goals ---------------------------------- */

function GoalsView({ goals, onSave, theme, onThemeChange, personalGoals, onPersonalGoalsChange }) {
  const [local, setLocal] = useState(goals);
  useEffect(() => setLocal(goals), [goals]);

  const [notes, setNotes] = useState(personalGoals);
  useEffect(() => setNotes(personalGoals), [personalGoals]);

  function commit(field, value) {
    const n = parseFloat(value);
    const updated = { ...local, [field]: isNaN(n) ? 0 : n };
    setLocal(updated);
    onSave(updated);
  }

  const fields = [
    { key: "calories", label: "Calories", suffix: "kcal" },
    { key: "protein", label: "Protein", suffix: "g" },
    { key: "carbs", label: "Carbohydrates", suffix: "g" },
    { key: "fat", label: "Fat", suffix: "g" },
  ];

  return (
    <div className="px-4 pt-4 pb-28">
      <Title size={25.5} className="block mb-1">Daily Goals</Title>
      <Caption className="block mb-4">Saved automatically and used every day.</Caption>
      <Card>
        {fields.map((f, i) => (
          <div key={f.key} className="px-4 py-4 flex items-center justify-between"
            style={{ borderTop: i > 0 ? `1px solid ${COLORS.line}` : "none" }}>
            <Title size={16}>{f.label}</Title>
            <div className="flex items-center gap-1.5">
              <input
                type="number" inputMode="decimal"
                value={local[f.key]}
                onChange={(e) => setLocal({ ...local, [f.key]: e.target.value })}
                onBlur={(e) => commit(f.key, e.target.value)}
                className="w-20 text-right bg-transparent outline-none"
                style={{ fontFamily: HEAVY, fontWeight: 600, fontSize: 22, color: COLORS.ink }}
              />
              <Caption>{f.suffix}</Caption>
            </div>
          </div>
        ))}
      </Card>

      <Eyebrow className="block mt-6 mb-2">Appearance</Eyebrow>
      <Card>
        <div className="px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {theme === "light" ? <Sun size={17} color={COLORS.ink} /> : <Moon size={17} color={COLORS.ink} />}
            <Title size={16}>{theme === "light" ? "Light mode" : "Dark mode"}</Title>
          </div>
          <div className="flex rounded-full p-1 gap-1" style={{ background: COLORS.track }}>
            <button
              onClick={() => onThemeChange("dark")}
              className="px-3 py-1.5 rounded-full transition-colors"
              style={{ background: theme === "dark" ? COLORS.ink : "transparent" }}
              aria-label="Dark mode"
            >
              <Moon size={14} color={theme === "dark" ? COLORS.onInk : COLORS.gray} />
            </button>
            <button
              onClick={() => onThemeChange("light")}
              className="px-3 py-1.5 rounded-full transition-colors"
              style={{ background: theme === "light" ? COLORS.ink : "transparent" }}
              aria-label="Light mode"
            >
              <Sun size={14} color={theme === "light" ? COLORS.onInk : COLORS.gray} />
            </button>
          </div>
        </div>
      </Card>

      <Eyebrow className="block mt-6 mb-2">Personal goals</Eyebrow>
      <Card>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={(e) => onPersonalGoalsChange(e.target.value)}
          rows={6}
          className="w-full px-4 py-3.5 outline-none resize-none text-[16.5px] bg-transparent"
          style={{ color: COLORS.ink, fontFamily: BODY }}
        />
      </Card>
    </div>
  );
}

/* ---------------------------------- Gym (preview) ---------------------------------- */

function GymPreview() {
  const stubNav = [
    { key: "workouts", label: "Workouts", icon: Dumbbell },
    { key: "exercises", label: "Exercises", icon: BookOpen },
    { key: "progress", label: "Progress", icon: History },
  ];
  return (
    <>
      <div className="px-4 pt-4 pb-28 flex flex-col items-center text-center" style={{ minHeight: "70vh" }}>
        <div className="flex-1 flex flex-col items-center justify-center">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mb-5"
            style={{ background: COLORS.panel, boxShadow: SHADOW }}
          >
            <Dumbbell size={26} color={COLORS.ink} />
          </div>
          <Title size={20.5} className="block mb-2">Gym tracking is coming</Title>
          <Caption className="block max-w-[260px]">
            This is where your workouts, sets, and lifts will live — same simple logging, different kind of tracking.
          </Caption>
        </div>
      </div>

      <div
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around py-2.5"
        style={{ background: COLORS.panel, boxShadow: "0 -2px 16px rgba(17,18,20,0.06)" }}
      >
        {stubNav.map((t) => (
          <div key={t.key} className="flex flex-col items-center gap-1 px-3 py-1" style={{ opacity: 0.35 }}>
            <t.icon size={20} color={COLORS.faint} strokeWidth={1.75} />
            <span className="text-[12px]" style={{ color: COLORS.faint, fontFamily: BODY, fontWeight: 500 }}>
              {t.label}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/* ---------------------------------- App root ---------------------------------- */

export default function MacroTracker() {
  const [loading, setLoading] = useState(true);
  const [storageWarning, setStorageWarning] = useState(false);
  const [foods, setFoods] = useState([]);
  const [savedMeals, setSavedMeals] = useState([]);
  const [goals, setGoals] = useState({ calories: 2200, protein: 200, carbs: 150, fat: 65 });
  const [theme, setTheme] = useState("dark"); // "dark" | "light"
  const [personalGoals, setPersonalGoals] = useState("");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [logsCache, setLogsCache] = useState({});
  const [view, setView] = useState("home");
  const [appMode, setAppMode] = useState("food"); // "food" | "gym"
  const [foodsTab, setFoodsTab] = useState("library"); // "library" | "meals"

  const [addOpen, setAddOpen] = useState(false);
  const [addDefaultMeal, setAddDefaultMeal] = useState(null);
  const [addPresetFood, setAddPresetFood] = useState(null);

  const [foodSheetOpen, setFoodSheetOpen] = useState(false);
  const [editingFood, setEditingFood] = useState(null);

  const [mealSheetOpen, setMealSheetOpen] = useState(false);
  const [editingSavedMeal, setEditingSavedMeal] = useState(null);
  const [slotPickerRecipe, setSlotPickerRecipe] = useState(null);

  const [editingEntry, setEditingEntry] = useState(null); // {mealKey, entry}

  const [historyLoading, setHistoryLoading] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const currentKey = dateKey(currentDate);
  const meals = logsCache[currentKey] || emptyMeals();

  // Keep the module-level palette in sync with the chosen theme. This runs
  // synchronously during render, before any child component functions are
  // invoked, so the whole tree picks up the right colors this pass.
  COLORS = theme === "light" ? LIGHT_COLORS : DARK_COLORS;
  ({ SHADOW, SHADOW_SM } = shadowsFor(theme));

  // initial load
  useEffect(() => {
    (async () => {
      // This flag is the ONLY thing that ever triggers seeding defaults.
      // Once it's true, a failed/empty read never seeds or overwrites
      // storage again — it just falls back to empty/default in memory for
      // this session, so a storage hiccup can never clobber real data.
      const initialized = await storageGetJSON("app-initialized", false);

      let f = await storageGetJSON("foods", null);
      let sm = await storageGetJSON("saved-meals", null);
      let g = await storageGetJSON("goals", null);
      let th = await storageGetJSON("theme", "dark");
      let pg = await storageGetJSON("personal-goals", "");
      let sawReadFailure = false;

      if (!initialized) {
        // Genuinely first run — safe to seed and persist.
        if (!f || f.length === 0) f = seedFoods();
        if (!sm) sm = seedSavedMeals(f);
        if (!g) g = { calories: 2200, protein: 200, carbs: 150, fat: 65 };
        await storageSetJSON("foods", f);
        await storageSetJSON("saved-meals", sm);
        await storageSetJSON("goals", g);
        await storageSetJSON("foods-library-version", 2);
        await storageSetJSON("app-initialized", true);
      } else {
        // We've been initialized before. An empty read now means storage
        // failed to load, not "no data" — use safe fallbacks in memory
        // only, and never write them back over whatever's actually stored.
        if (!f || f.length === 0) { f = seedFoods(); sawReadFailure = true; }
        if (!sm) sm = [];
        if (!g) { g = { calories: 2200, protein: 200, carbs: 150, fat: 65 }; sawReadFailure = true; }

        // One-time, additive backfill: adds any newer default foods you
        // don't already have (matched by name) without touching anything
        // you've already added or edited. Only runs on a successful read.
        if (!sawReadFailure) {
          const foodsLibraryVersion = await storageGetJSON("foods-library-version", 0);
          if (foodsLibraryVersion < 2) {
            const merged = mergeMissingDefaultFoods(f);
            if (merged.length !== f.length) {
              f = merged;
              await storageSetJSON("foods", f);
            }
            await storageSetJSON("foods-library-version", 2);
          }
        }
      }

      setFoods(f);
      setSavedMeals(sm);
      setGoals(g);
      setTheme(th === "light" ? "light" : "dark");
      setPersonalGoals(typeof pg === "string" ? pg : "");
      setStorageWarning(sawReadFailure);
      setLoading(false);
    })();
  }, []);

  // load log for the visible date
  useEffect(() => {
    if (logsCache[currentKey]) return;
    (async () => {
      const data = await storageGetJSON("log:" + currentKey, emptyMeals());
      setLogsCache((prev) => ({ ...prev, [currentKey]: data }));
    })();
  }, [currentKey]);

  // load the trailing 30 days once History is opened, so weekly/monthly averages have data
  useEffect(() => {
    if (view !== "history") return;
    const keys = lastNDateKeys(30).map((d) => d.key);
    const missing = keys.filter((k) => !(k in logsCache));
    if (missing.length === 0) return;
    setHistoryLoading(true);
    (async () => {
      const results = await Promise.all(missing.map(async (k) => [k, await storageGetJSON("log:" + k, emptyMeals())]));
      setLogsCache((prev) => {
        const next = { ...prev };
        results.forEach(([k, v]) => { next[k] = v; });
        return next;
      });
      setHistoryLoading(false);
    })();
  }, [view]);

  const totals = useMemo(() => sumMeals(meals), [meals]);

  const weeklyDayList = useMemo(() => lastNDateKeys(7), []);
  const monthlyDayList = useMemo(() => lastNDateKeys(30), []);
  const weeklyStats = useMemo(() => buildHistoryStats(weeklyDayList, logsCache), [weeklyDayList, logsCache]);
  const monthlyStats = useMemo(() => buildHistoryStats(monthlyDayList, logsCache), [monthlyDayList, logsCache]);

  const saveMealsForKey = useCallback((key, updated) => {
    setLogsCache((prev) => ({ ...prev, [key]: updated }));
    storageSetJSON("log:" + key, updated);
  }, []);

  function addEntry(mealKey, entry) {
    const updated = { ...meals, [mealKey]: [...(meals[mealKey] || []), entry] };
    saveMealsForKey(currentKey, updated);
  }

  function deleteEntry(mealKey, entryId) {
    const updated = { ...meals, [mealKey]: (meals[mealKey] || []).filter((e) => e.id !== entryId) };
    saveMealsForKey(currentKey, updated);
  }

  function duplicateEntry(mealKey, entry) {
    const copy = { ...entry, id: uid() };
    const updated = { ...meals, [mealKey]: [...(meals[mealKey] || []), copy] };
    saveMealsForKey(currentKey, updated);
  }

  function startEditEntry(mealKey, entry) {
    const originFood = foods.find((f) => f.id === entry.foodId);
    setEditingEntry({ mealKey, entry });
    if (originFood) {
      setAddDefaultMeal(mealKey);
      setAddPresetFood(originFood);
      setAddOpen(true);
    }
  }

  function onAddConfirm(mealKey, entry) {
    if (editingEntry) {
      const updated = {
        ...meals,
        [editingEntry.mealKey]: (meals[editingEntry.mealKey] || []).filter((e) => e.id !== editingEntry.entry.id),
      };
      updated[mealKey] = [...(updated[mealKey] || []), entry];
      saveMealsForKey(currentKey, updated);
      setEditingEntry(null);
    } else {
      addEntry(mealKey, entry);
    }
  }

  function saveFoods(newFoods) {
    setFoods(newFoods);
    storageSetJSON("foods", newFoods);
  }

  function upsertFood(food) {
    const exists = foods.some((f) => f.id === food.id);
    const updated = exists ? foods.map((f) => (f.id === food.id ? food : f)) : [...foods, food];
    saveFoods(updated);
  }

  function deleteFood(id) {
    saveFoods(foods.filter((f) => f.id !== id));
  }

  function toggleFavorite(id) {
    saveFoods(foods.map((f) => (f.id === id ? { ...f, favorite: !f.favorite } : f)));
  }

  function importProduce() {
    const { merged, addedCount } = mergeAdditionalFoods(foods, PRODUCE_LIBRARY);
    if (addedCount > 0) saveFoods(merged);
    setToast(addedCount > 0 ? `Added ${addedCount} fruits & veggies to your library.` : "Your library already has all of these.");
  }

  function saveGoals(g) {
    setGoals(g);
    storageSetJSON("goals", g);
  }

  function saveTheme(t) {
    setTheme(t);
    storageSetJSON("theme", t);
  }

  function savePersonalGoals(text) {
    setPersonalGoals(text);
    storageSetJSON("personal-goals", text);
  }

  function saveSavedMeals(list) {
    setSavedMeals(list);
    storageSetJSON("saved-meals", list);
  }

  function upsertSavedMeal(recipe) {
    const exists = savedMeals.some((r) => r.id === recipe.id);
    const updated = exists ? savedMeals.map((r) => (r.id === recipe.id ? recipe : r)) : [...savedMeals, recipe];
    saveSavedMeals(updated);
  }

  function deleteSavedMeal(id) {
    saveSavedMeals(savedMeals.filter((r) => r.id !== id));
  }

  function logRecipeToMeal(recipe, mealKey) {
    const entries = recipe.items
      .map((i) => {
        const food = foods.find((f) => f.id === i.foodId);
        if (!food) return null;
        const mult = i.amount / food.perAmount;
        return {
          id: uid(),
          foodId: food.id,
          foodName: food.name,
          amount: i.amount,
          unit: food.perUnit,
          calories: Math.round(food.calories * mult),
          protein: round(food.protein * mult),
          carbs: round(food.carbs * mult),
          fat: round(food.fat * mult),
        };
      })
      .filter(Boolean);
    if (entries.length === 0) return;
    const updated = { ...meals, [mealKey]: [...(meals[mealKey] || []), ...entries] };
    saveMealsForKey(currentKey, updated);
  }

  function handleMealTap(recipe) {
    if (recipe.mealTag) {
      logRecipeToMeal(recipe, recipe.mealTag);
    } else {
      setSlotPickerRecipe(recipe);
    }
  }

  function openFullAdd() {
    setAddPresetFood(null);
    setAddDefaultMeal(null);
    setEditingEntry(null);
    setAddOpen(true);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: COLORS.bg }}>
        <Loader2 className="animate-spin" color={COLORS.gray} size={22} />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: COLORS.bg, fontFamily: BODY }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap');
        * { -webkit-tap-highlight-color: transparent; }
        body, input, textarea, span, div { font-weight: 500; }
      `}</style>

      {storageWarning && (
        <div
          className="fixed top-0 left-0 right-0 z-50 flex items-center justify-center gap-2 py-2.5 px-4 text-center"
          style={{ background: "#3A2A1F", color: COLORS.ink, fontFamily: BODY, fontSize: 14.5, fontWeight: 500 }}
        >
          Couldn't load your saved data just now — showing defaults for this session only. Nothing has been overwritten; try reopening the app.
        </div>
      )}

      <div className="sticky top-0 z-40 flex justify-center pt-3 pb-1" style={{ background: COLORS.bg }}>
        <div className="inline-flex rounded-full p-1 gap-1" style={{ background: COLORS.panel, boxShadow: SHADOW_SM }}>
          <button
            onClick={() => setAppMode("food")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full active:scale-95 transition-transform"
            style={{ background: appMode === "food" ? COLORS.ink : "transparent" }}
          >
            <UtensilsCrossed size={14} color={appMode === "food" ? COLORS.onInk : COLORS.gray} />
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 15, color: appMode === "food" ? COLORS.onInk : COLORS.gray }}>
              Food
            </span>
          </button>
          <button
            onClick={() => setAppMode("gym")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full active:scale-95 transition-transform"
            style={{ background: appMode === "gym" ? COLORS.ink : "transparent" }}
          >
            <Dumbbell size={14} color={appMode === "gym" ? COLORS.onInk : COLORS.gray} />
            <span style={{ fontFamily: BODY, fontWeight: 600, fontSize: 15, color: appMode === "gym" ? COLORS.onInk : COLORS.gray }}>
              Gym
            </span>
          </button>
        </div>
      </div>

      {appMode === "food" && (
        <>
          {view === "home" && (
            <Dashboard
              currentDate={currentDate}
              setCurrentDate={setCurrentDate}
              totals={totals}
              goals={goals}
              meals={meals}
              savedMeals={savedMeals}
              onMealTap={handleMealTap}
              onEditEntry={startEditEntry}
              onDeleteEntry={deleteEntry}
              onDuplicateEntry={duplicateEntry}
            />
          )}
          {view === "foods" && (
            <>
              <div className="px-4 pt-4 pb-1">
                <Title size={25.5} className="block mb-1">Foods</Title>
                <Caption className="block mb-4">
                  {foodsTab === "library" ? "Your ingredients and staples." : "Combos you can log in one tap."}
                </Caption>
                <div className="flex gap-2">
                  <OutlineButton active={foodsTab === "library"} onClick={() => setFoodsTab("library")}>Ingredients</OutlineButton>
                  <OutlineButton active={foodsTab === "meals"} onClick={() => setFoodsTab("meals")}>Saved meals</OutlineButton>
                </div>
              </div>
              {foodsTab === "library" && (
                <LibraryView
                  embedded
                  foods={foods}
                  onNew={() => { setEditingFood(null); setFoodSheetOpen(true); }}
                  onEdit={(f) => { setEditingFood(f); setFoodSheetOpen(true); }}
                  onToggleFavorite={toggleFavorite}
                  onImportProduce={importProduce}
                />
              )}
              {foodsTab === "meals" && (
                <MealsLibraryView
                  embedded
                  savedMeals={savedMeals}
                  foods={foods}
                  onNew={() => { setEditingSavedMeal(null); setMealSheetOpen(true); }}
                  onEdit={(r) => { setEditingSavedMeal(r); setMealSheetOpen(true); }}
                  onLogTap={handleMealTap}
                />
              )}
            </>
          )}
          {view === "history" && (
            <HistoryView weeklyStats={weeklyStats} monthlyStats={monthlyStats} goals={goals} loading={historyLoading} />
          )}
          {view === "goals" && (
            <GoalsView
              goals={goals}
              onSave={saveGoals}
              theme={theme}
              onThemeChange={saveTheme}
              personalGoals={personalGoals}
              onPersonalGoalsChange={savePersonalGoals}
            />
          )}

          {view === "home" && (
            <button
              onClick={openFullAdd}
              className="fixed z-40 rounded-full flex items-center justify-center active:scale-95 transition-transform"
              style={{ right: 20, bottom: 92, width: 56, height: 56, background: COLORS.ink, boxShadow: "0 8px 20px rgba(17,18,20,0.28)" }}
              aria-label="Add food"
            >
              <Plus color={COLORS.onInk} size={24} />
            </button>
          )}

          <div className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around py-2.5"
            style={{ background: COLORS.panel, boxShadow: "0 -2px 16px rgba(17,18,20,0.06)" }}>
            {[
              { key: "home", label: "Home", icon: Home },
              { key: "foods", label: "Foods", icon: BookOpen },
              { key: "history", label: "History", icon: History },
              { key: "goals", label: "Goals", icon: Target },
            ].map((t) => (
              <button key={t.key} onClick={() => setView(t.key)} className="flex flex-col items-center gap-1 px-3 py-1">
                <t.icon size={20} color={view === t.key ? COLORS.ink : COLORS.faint} strokeWidth={view === t.key ? 2.25 : 1.75} />
                <span className="text-[12px]" style={{ color: view === t.key ? COLORS.ink : COLORS.faint, fontFamily: BODY, fontWeight: 500 }}>
                  {t.label}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {appMode === "gym" && <GymPreview />}

      {toast && (
        <div
          className="fixed left-1/2 z-50 px-4 py-3 rounded-2xl text-center"
          style={{
            bottom: appMode === "food" ? 92 : 24,
            transform: "translateX(-50%)",
            background: COLORS.ink,
            color: COLORS.onInk,
            fontFamily: BODY,
            fontWeight: 600,
            fontSize: 15,
            boxShadow: SHADOW,
            maxWidth: "88%",
          }}
        >
          {toast}
        </div>
      )}

      <AddFoodSheet
        open={addOpen}
        onClose={() => { setAddOpen(false); setEditingEntry(null); }}
        foods={foods}
        defaultMeal={addDefaultMeal}
        presetFood={addPresetFood}
        onConfirm={onAddConfirm}
      />

      <FoodEditSheet
        open={foodSheetOpen}
        onClose={() => setFoodSheetOpen(false)}
        initial={editingFood}
        onSave={upsertFood}
        onDelete={deleteFood}
      />

      <SavedMealSheet
        open={mealSheetOpen}
        onClose={() => setMealSheetOpen(false)}
        initial={editingSavedMeal}
        foods={foods}
        onSave={upsertSavedMeal}
        onDelete={deleteSavedMeal}
      />

      <MealSlotPicker
        recipe={slotPickerRecipe}
        onClose={() => setSlotPickerRecipe(null)}
        onPick={(mealKey) => { logRecipeToMeal(slotPickerRecipe, mealKey); setSlotPickerRecipe(null); }}
      />
    </div>
  );
}
