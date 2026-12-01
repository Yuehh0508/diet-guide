// Calorie math for the diet guide. Pure functions, no DOM, so they can be tested on their own.
// Goals are stored in kg and cm; messages are written in the profile's own units.

import { formatHeight, formatWeight } from "./units.js";

export const KCAL_PER_KG_FAT = 7700;

export const ACTIVITY_LEVELS = {
  sedentary: { label: "Mostly sitting (little exercise)", factor: 1.2 },
  light: { label: "Light exercise 1–2 days/week", factor: 1.375 },
  moderate: { label: "Moderate exercise 3–5 days/week", factor: 1.55 },
  active: { label: "Hard exercise 6–7 days/week", factor: 1.725 },
};

// Commonly cited floors below which a diet should be supervised by a professional.
const MIN_DAILY_KCAL = { male: 1500, female: 1200 };

// Losing more than about 1% of body weight per week is generally considered too fast.
const MAX_WEEKLY_LOSS_FRACTION = 0.01;
// Gaining faster than about 0.5% a week adds mostly fat rather than muscle.
const MAX_WEEKLY_GAIN_FRACTION = 0.005;
// When maintaining, staying within this much of the starting weight counts as on track.
const MAINTAIN_RANGE_KG = 1;

export const GOAL_TYPES = {
  lose: { label: "Lose weight", verb: "lose" },
  maintain: { label: "Keep my weight", verb: "keep" },
  gain: { label: "Gain weight", verb: "gain" },
};

/** Mifflin-St Jeor basal metabolic rate, in kcal/day. */
export function basalMetabolicRate({ sex, weightKg, heightCm, age }) {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

/** Validates a goal (body stats plus what to do with weight) and returns a list of human-readable problems (empty if valid). */
export function validateGoal(goal) {
  const problems = [];
  const { units, goalType, sex, age, heightCm, weightKg, activity, changeKg, weeks } = goal;
  if (!GOAL_TYPES[goalType]) problems.push("Choose whether to lose, keep, or gain weight.");
  if (sex !== "male" && sex !== "female") problems.push("Choose a sex for the calorie formula.");
  if (!(age >= 15 && age <= 100)) problems.push("Age must be between 15 and 100.");
  if (!(heightCm >= 120 && heightCm <= 230)) {
    problems.push(`Height must be between ${formatHeight(120, units)} and ${formatHeight(230, units)}.`);
  }
  problems.push(...validateWeight(weightKg, units));
  if (!ACTIVITY_LEVELS[activity]) problems.push("Choose an activity level.");
  // Keeping a weight needs no amount or time frame.
  if (goalType === "lose" || goalType === "gain") {
    const verb = GOAL_TYPES[goalType].verb;
    if (!(changeKg > 0)) problems.push(`Weight to ${verb} must be more than ${formatWeight(0, units)}.`);
    else if (changeKg >= weightKg) {
      problems.push(`Weight to ${verb} must be less than your current weight (${formatWeight(weightKg, units)}).`);
    }
    if (!(weeks >= 1 && weeks <= 104)) problems.push("Time frame must be between 1 and 104 weeks.");
  }
  return problems;
}

/** A warning when the weekly change is faster than the given share of body weight, else null. */
function paceWarning(goal, maxFraction, verb, pace, consequence = "") {
  const weeklyKg = goal.changeKg / goal.weeks;
  const safeWeeklyKg = goal.weightKg * maxFraction;
  if (weeklyKg <= safeWeeklyKg) return null;
  const saferWeeks = Math.ceil(goal.changeKg / safeWeeklyKg);
  return (
    `${verb} ${formatWeight(weeklyKg, goal.units)} a week is faster than ${pace} ` +
    `(about ${formatWeight(safeWeeklyKg, goal.units)} a week for you)${consequence}. Consider ${saferWeeks} weeks instead.`
  );
}

/**
 * Turns a goal into a daily plan: maintenance calories, how many calories a day to eat less
 * (losing) or more (gaining), the resulting daily calorie target, and any safety warnings.
 */
export function dailyPlan(goal) {
  const bmr = basalMetabolicRate(goal);
  const maintenance = Math.round(bmr * ACTIVITY_LEVELS[goal.activity].factor);
  const dailyChange = goal.goalType === "maintain" ? 0 : Math.round((goal.changeKg * KCAL_PER_KG_FAT) / (goal.weeks * 7));
  const minimum = MIN_DAILY_KCAL[goal.sex];
  const warnings = [];

  // Rounded parts are added or subtracted so the numbers shown to the user add up exactly.
  let target = maintenance;
  if (goal.goalType === "lose") {
    target = Math.max(maintenance - dailyChange, minimum);
    warnings.push(paceWarning(goal, MAX_WEEKLY_LOSS_FRACTION, "Losing", "the usual safe pace"));
    if (maintenance - dailyChange < minimum) {
      warnings.push(
        `This goal would put you below ${minimum} kcal a day, so your target is held at ${minimum}. ` +
          "You will reach the goal more slowly than planned.",
      );
    }
  } else if (goal.goalType === "gain") {
    target = maintenance + dailyChange;
    warnings.push(
      paceWarning(goal, MAX_WEEKLY_GAIN_FRACTION, "Gaining", "a lean pace", ", so much of the extra would be fat"),
    );
  }

  return { bmr: Math.round(bmr), maintenance, dailyChange, target, warnings: warnings.filter(Boolean) };
}

/** Calories in a portion, given the food's kcal per 100 g. */
export function portionCalories(kcalPer100g, grams) {
  return Math.round((kcalPer100g * grams) / 100);
}

/** Total calories of a meal made of several foods, each { food, grams }. */
export function mealCalories(items) {
  return items.reduce((sum, item) => sum + portionCalories(item.food.kcalPer100g, item.grams), 0);
}

/**
 * Judges one meal (one or more foods) against the day's target, counting meals already
 * eaten today. Returns a verdict ("good" | "caution" | "over") and plain-language advice.
 */
export function judgeMeal({ items, dailyTarget, eatenSoFar, goalType = "lose" }) {
  const kcal = mealCalories(items);
  const remainingBefore = dailyTarget - eatenSoFar;
  const remainingAfter = remainingBefore - kcal;
  const shareOfDay = kcal / dailyTarget;
  const advice = [];

  let verdict;
  const overNote = {
    lose: "Today you would not have a deficit from this meal.",
    maintain: "Eating more than this most days would slowly add weight.",
    gain: "A little over is fine when gaining, but going far over most days adds mostly fat.",
  };
  if (remainingAfter < 0) {
    verdict = "over";
    advice.push(
      `This meal is ${kcal} kcal, which takes you ${-remainingAfter} kcal over today's target. ${overNote[goalType]}`,
    );
  } else if (shareOfDay > 0.4 && goalType !== "gain") {
    // A big meal is a concern when eating less, but often the easiest way to eat enough when gaining.
    verdict = "caution";
    advice.push(
      `This meal is ${kcal} kcal, ${Math.round(shareOfDay * 100)}% of your whole day. ` +
        `It still fits, leaving ${remainingAfter} kcal, but it is a large share for one meal.`,
    );
  } else {
    verdict = "good";
    advice.push(`This meal is ${kcal} kcal and fits your plan, leaving ${remainingAfter} kcal for today.`);
  }

  // Tips written for eating less would work against a gain goal, so gaining uses its own tips.
  const tipField = goalType === "gain" ? "gainTip" : "tip";
  const tips = new Set(items.map((item) => item.food[tipField]).filter(Boolean));
  advice.push(...tips);

  return { kcal, verdict, remainingAfter, advice };
}

/**
 * The day at a glance. Exercise is shown but not added to what is left: the daily target already
 * includes the user's usual activity level, so adding workouts on top would count them twice.
 */
export function dayOverview({ target, eaten, burned }) {
  return { target, eaten, burned, left: Math.max(target - eaten, 0), over: Math.max(eaten - target, 0) };
}

/**
 * Weight progress toward the goal. The goal's body weight is the starting point, and the latest
 * logged weight (entries oldest first) is where the user is now. Values are not rounded here:
 * rounding to 0.1 kg before converting to pounds would make the pounds shown slightly wrong.
 */
export function progressSummary({ startKg, goalType = "lose", changeKg, entries }) {
  const latestKg = entries.length ? entries[entries.length - 1].kg : startKg;
  // How much the weight moved in the goal's direction (for keeping: how far it drifted).
  const direction = goalType === "gain" ? 1 : -1;
  const goalKg = startKg + direction * (goalType === "maintain" ? 0 : changeKg);
  const changedKg = goalType === "maintain" ? latestKg - startKg : direction * (latestKg - startKg);
  if (goalType === "maintain") {
    return { startKg, latestKg, goalKg, changedKg, leftKg: 0, reached: Math.abs(changedKg) <= MAINTAIN_RANGE_KG };
  }
  const leftKg = Math.max(direction * (goalKg - latestKg), 0);
  return { startKg, latestKg, goalKg, changedKg, leftKg, reached: leftKg < 1e-9 };
}

export function validateWeight(kg, units) {
  return kg >= 35 && kg <= 300 ? [] : [`Weight must be between ${formatWeight(35, units)} and ${formatWeight(300, units)}.`];
}
