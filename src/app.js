import {
  ACTIVITY_LEVELS,
  GOAL_TYPES,
  KCAL_PER_KG_FAT,
  dailyPlan,
  dayOverview,
  judgeMeal,
  progressSummary,
  validateGoal,
  validateWeight,
} from "./calculator.js";
import {
  EXERCISES,
  INTENSITIES,
  customExercise,
  exerciseCalories,
  findExercise,
  validateExercise,
} from "./exercises.js";
import { searchFoods } from "./foodSearch.js";
import { FOODS, findFood } from "./foods.js";
import {
  createProfile,
  deleteProfile,
  deleteTodaysExercise,
  deleteTodaysMeal,
  deleteWeight,
  findProfile,
  loadProfiles,
  logWeight,
  migrateSingleGoal,
  pastMealDays,
  replaceTodaysMeal,
  saveTodaysExercise,
  saveTodaysMeals,
  todaysExercise,
  todaysMeals,
  updateProfile,
  weightLog,
} from "./profiles.js";
import { mealItemsForEditing } from "./meals.js";
import { mealTypeForHour, suggestAlternatives } from "./suggestions.js";
import {
  cmToFeetInches,
  feetInchesToCm,
  formatHeight,
  formatWeight,
  fromKg,
  isUs,
  toKg,
  weightUnit,
} from "./units.js";

const OTHER_FOOD = "__other__";
const OTHER_EXERCISE = "__other__";
const VERDICT_TITLES = {
  good: "Good for your goal",
  caution: "Fits, but it's a big meal",
  over: "Over today's target",
};

const homeView = document.getElementById("home-view");
const profileView = document.getElementById("profile-view");
const profileForm = document.getElementById("profile-form");
const mealForm = document.getElementById("meal-form");
const planBox = document.getElementById("plan");
const verdictBox = document.getElementById("verdict");
const goalSummary = document.getElementById("goal-summary");
const profileTitle = document.getElementById("profile-title");
const profileHeading = document.getElementById("profile-heading");
const renameForm = document.getElementById("rename-form");
const exerciseForm = document.getElementById("exercise-form");
const weightForm = document.getElementById("weight-form");

// The profile on screen, or null while a new one is being created.
let currentProfile = null;
let plan = null;

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function showErrors(listId, problems) {
  document.getElementById(listId).innerHTML = problems.map((p) => `<li>${escapeHtml(p)}</li>`).join("");
}

function fillSelects() {
  profileForm.goalType.innerHTML = Object.entries(GOAL_TYPES)
    .map(([value, type]) => `<option value="${value}">${type.label}</option>`)
    .join("");
  profileForm.activity.innerHTML =
    '<option value="">Choose…</option>' +
    Object.entries(ACTIVITY_LEVELS)
      .map(([value, level]) => `<option value="${value}">${level.label}</option>`)
      .join("");
  const groups = [...new Set(EXERCISES.map((exercise) => exercise.group))];
  exerciseForm.exercise.innerHTML =
    '<option value="">Choose…</option>' +
    groups
      .map((group) => {
        const options = EXERCISES.filter((exercise) => exercise.group === group)
          .map((exercise) => `<option>${escapeHtml(exercise.name)}</option>`)
          .join("");
        return `<optgroup label="${group}">${options}</optgroup>`;
      })
      .join("") +
    `<option value="${OTHER_EXERCISE}">Something else…</option>`;
  exerciseForm.intensity.innerHTML =
    '<option value="">Choose…</option>' +
    Object.entries(INTENSITIES)
      .map(([value, level]) => `<option value="${value}">${level.label}</option>`)
      .join("");
}

function showCustomExerciseFields() {
  const isOther = exerciseForm.exercise.value === OTHER_EXERCISE;
  exerciseForm.querySelectorAll(".custom-exercise").forEach((field) => (field.hidden = !isOther));
}

// The units the goal form's fields are currently written in, so switching units can convert them.
let formUnits = "metric";

/** Shows the right height fields and unit labels for metric or U.S. units. */
function showUnits(units) {
  profileForm.querySelectorAll(".metric-only").forEach((field) => (field.hidden = isUs(units)));
  profileForm.querySelectorAll(".us-only").forEach((field) => (field.hidden = !isUs(units)));
  document.querySelectorAll(".weight-unit").forEach((label) => (label.textContent = weightUnit(units)));
}

/** Reads the goal form, converting what was typed in the form's units to kg and cm. */
function readGoal() {
  const data = new FormData(profileForm);
  const number = (field) => Number(data.get(field));
  return {
    units: formUnits,
    goalType: data.get("goalType"),
    sex: data.get("sex"),
    age: number("age"),
    heightCm: isUs(formUnits) ? feetInchesToCm(number("heightFt"), number("heightIn")) : number("heightCm"),
    weightKg: toKg(number("weight"), formUnits),
    activity: data.get("activity"),
    // Keeping a weight has no amount or time frame.
    changeKg: data.get("goalType") === "maintain" ? 0 : toKg(number("change"), formUnits),
    weeks: data.get("goalType") === "maintain" ? 0 : number("weeks"),
  };
}

/** Writes height and weights into the form in the given units; empty values stay empty. */
function fillMeasurements({ heightCm, weightKg, changeKg }, units) {
  const show = (value, convert) => (value > 0 ? convert(value) : "");
  const { feet, inches } = cmToFeetInches(heightCm || 0);
  profileForm.elements.heightCm.value = show(heightCm, (cm) => Math.round(cm * 10) / 10);
  profileForm.elements.heightFt.value = heightCm > 0 ? feet : "";
  profileForm.elements.heightIn.value = heightCm > 0 ? inches : "";
  profileForm.elements.weight.value = show(weightKg, (kg) => fromKg(kg, units));
  profileForm.elements.change.value = show(changeKg, (kg) => fromKg(kg, units));
}

function setFormUnits(units) {
  formUnits = units;
  profileForm.elements.units.value = units;
  showUnits(units);
}

/** Keeping a weight needs no amount or weeks, and the amount's label says lose or gain. */
function showGoalTypeFields() {
  const goalType = profileForm.elements.goalType.value;
  profileForm.querySelectorAll(".change-only").forEach((field) => (field.hidden = goalType === "maintain"));
  document.getElementById("change-verb").textContent = GOAL_TYPES[goalType].verb;
}

function fillProfileForm(profile) {
  const { goal } = profile;
  profileForm.elements.name.value = profile.name;
  setFormUnits(goal.units ?? "metric");
  for (const field of ["goalType", "sex", "age", "activity"]) profileForm.elements[field].value = goal[field];
  profileForm.elements.weeks.value = goal.weeks > 0 ? goal.weeks : "";
  showGoalTypeFields();
  fillMeasurements(goal, formUnits);
}

function goalDescription(goal) {
  if (goal.goalType === "maintain") return `Keep ${formatWeight(goal.weightKg, goal.units)}`;
  const verb = goal.goalType === "gain" ? "Gain" : "Lose";
  return `${verb} ${formatWeight(goal.changeKg, goal.units)} in ${goal.weeks} weeks`;
}

// ---- Home screen ----

function showHome() {
  currentProfile = null;
  plan = null;
  const profiles = loadProfiles();
  document.getElementById("profiles-empty").hidden = profiles.length > 0;
  document.getElementById("profile-list").innerHTML = profiles
    .map((profile) => {
      const valid = validateGoal(profile.goal).length === 0;
      const kcal = valid ? `${dailyPlan(profile.goal).target} kcal/day` : "";
      return `
        <li>
          <button type="button" class="profile-item" data-id="${escapeHtml(profile.id)}">
            <span><strong>${escapeHtml(profile.name)}</strong><small>${valid ? goalDescription(profile.goal) : ""}</small></span>
            <span class="kcal">${kcal}</span>
          </button>
        </li>`;
    })
    .join("");
  profileView.hidden = true;
  homeView.hidden = false;
  window.scrollTo(0, 0);
}

// ---- Profile screen ----

function showRenameForm(editing) {
  profileHeading.hidden = editing;
  renameForm.hidden = !editing;
  showErrors("rename-errors", []);
  if (editing) {
    renameForm.elements.name.value = currentProfile.name;
    renameForm.elements.name.select();
  }
}

function resetProfileScreen() {
  profileForm.reset();
  setFormUnits("metric");
  showGoalTypeFields();
  resetMealForm();
  exerciseForm.reset();
  showCustomExerciseFields();
  showErrors("exercise-errors", []);
  weightForm.reset();
  showErrors("weight-errors", []);
  document.getElementById("weight-saved").hidden = true;
  document.getElementById("exercise-saved").hidden = true;
  renameForm.hidden = true;
  profileHeading.hidden = false;
  showErrors("rename-errors", []);
  showErrors("profile-errors", []);
  showErrors("meal-errors", []);
  verdictBox.hidden = true;
  homeView.hidden = true;
  profileView.hidden = false;
  window.scrollTo(0, 0);
}

function openProfile(id) {
  const profile = findProfile(id);
  if (!profile) return showHome();
  resetProfileScreen();
  currentProfile = profile;
  profileTitle.textContent = profile.name;
  profileTitle.disabled = false;
  document.getElementById("delete-profile").hidden = false;
  fillProfileForm(profile);
  plan = dailyPlan(profile.goal);
  renderPlan();
  showGoalSummary(profile.goal);
  renderExercise();
  renderProgress();
  document.getElementById("profile-tabs").hidden = false;
  showTab("diet");
}

function startNewProfile() {
  resetProfileScreen();
  currentProfile = null;
  plan = null;
  // A new profile is named in the goal form, so the title is not clickable yet.
  profileTitle.textContent = "New profile";
  profileTitle.disabled = true;
  document.getElementById("delete-profile").hidden = true;
  planBox.hidden = true;
  document.getElementById("meal-section").hidden = true;
  document.getElementById("today-section").hidden = true;
  document.getElementById("history-section").hidden = true;
  // Exercise needs the body weight from a saved goal, so the tabs appear once the profile exists.
  document.getElementById("profile-tabs").hidden = true;
  document.getElementById("overview").hidden = true;
  showTab("diet");
  showGoalForm();
  profileForm.elements.name.focus();
}

// Once a goal is saved, show a one-line summary instead of the full form so returning users go straight to their meals.
function showGoalSummary(goal) {
  const activity = ACTIVITY_LEVELS[goal.activity].label.toLowerCase();
  document.getElementById("goal-summary-text").textContent =
    `${goalDescription(goal)}. ${formatHeight(goal.heightCm, goal.units)}, ${formatWeight(goal.weightKg, goal.units)}, ` +
    `age ${goal.age}, ${activity}.`;
  goalSummary.hidden = false;
  profileForm.hidden = true;
}

function showGoalForm() {
  goalSummary.hidden = true;
  profileForm.hidden = false;
}

// Pounds get their own round figure (about 3,500 kcal per lb), so that line shows "≈" rather than "=".
function changeStep(goal) {
  if (goal.goalType === "maintain") return "To keep your weight, you eat about that much: no deficit or surplus.";
  const losing = goal.goalType === "lose";
  const what = losing ? "Losing 1 {unit} of body fat" : "Gaining 1 {unit}";
  const result = `<strong>${plan.dailyChange} kcal</strong> ${losing ? "less" : "more"} per day.`;
  const days = `(${goal.weeks} weeks × 7 days)`;
  if (isUs(goal.units)) {
    return `${what.replace("{unit}", "lb")} takes about 3,500 kcal. ${formatWeight(goal.changeKg, "us")} × 3,500 ÷ ${days}
      ≈ ${result}`;
  }
  const perKg = KCAL_PER_KG_FAT.toLocaleString("en-US");
  return `${what.replace("{unit}", "kg")} takes about ${perKg} kcal. ${formatWeight(goal.changeKg, "metric")} × ${perKg} ÷
    ${days} = ${result}`;
}

function lastPlanStep(goal) {
  if (goal.goalType === "maintain") return `So you eat <strong>${plan.target} kcal</strong> per day.`;
  if (goal.goalType === "gain") {
    return `${plan.maintenance} + ${plan.dailyChange} = <strong>${plan.target} kcal</strong> to eat per day.`;
  }
  const unheldTarget = plan.maintenance - plan.dailyChange;
  return plan.target > unheldTarget
    ? `That would be ${unheldTarget} kcal, which is below the safe minimum, so your target is held at ${plan.target} kcal.`
    : `${plan.maintenance} − ${plan.dailyChange} = <strong>${plan.target} kcal</strong> to eat per day.`;
}

/** Walks through the calculation with the user's own numbers, so the target is not a mystery. */
function planExplanation(goal) {
  const activity = ACTIVITY_LEVELS[goal.activity];
  return `
    <details class="plan-explainer">
      <summary>How is this worked out?</summary>
      <ol>
        <li>At rest, your body burns about <strong>${plan.bmr} kcal</strong> a day. This comes from your sex, age,
          height, and weight (the Mifflin-St Jeor formula).</li>
        <li>Your activity level (${escapeHtml(activity.label.toLowerCase())}) multiplies that by ${activity.factor}:
          about <strong>${plan.maintenance} kcal</strong> a day keeps your weight the same.</li>
        <li>${changeStep(goal)}</li>
        <li>${lastPlanStep(goal)}</li>
      </ol>
    </details>`;
}

function changeStat(goalType) {
  if (goalType === "gain") return `<div class="stat"><strong>+${plan.dailyChange}</strong><span>daily surplus needed</span></div>`;
  if (goalType === "maintain") return '<div class="stat"><strong>0</strong><span>no change needed</span></div>';
  return `<div class="stat"><strong>−${plan.dailyChange}</strong><span>daily deficit needed</span></div>`;
}

function renderPlan() {
  const warnings = plan.warnings.map((w) => `<p class="warning">${escapeHtml(w)}</p>`).join("");
  planBox.innerHTML = `
    <div class="stats">
      <div class="stat"><strong>${plan.maintenance}</strong><span>kcal to stay the same</span></div>
      ${changeStat(currentProfile.goal.goalType)}
      <div class="stat target"><strong>${plan.target}</strong><span>kcal to eat per day</span></div>
    </div>
    ${warnings}
    ${planExplanation(currentProfile.goal)}`;
  planBox.hidden = false;
  document.getElementById("meal-section").hidden = false;
  document.getElementById("today-section").hidden = false;
  document.getElementById("history-section").hidden = false;
  renderToday();
}

function describeMealFoods(meal) {
  // Meals logged before multi-food meals have a single foodName and grams instead of items.
  const items = meal.items ?? [{ name: meal.foodName, grams: meal.grams }];
  return items.map((item) => `${item.grams} g ${escapeHtml(item.name)}`).join(" + ");
}

function renderToday() {
  const meals = todaysMeals(currentProfile.id);
  const eaten = meals.reduce((sum, meal) => sum + meal.kcal, 0);
  document.getElementById("today-empty").hidden = meals.length > 0;
  document.getElementById("clear-today").hidden = meals.length === 0;
  document.getElementById("today-list").innerHTML = meals
    .map(
      (m, index) => `
        <li>
          <span>${escapeHtml(m.mealType)}: ${describeMealFoods(m)}, ${m.kcal} kcal</span>
          <button type="button" class="edit-entry secondary" data-index="${index}"
            aria-label="Edit this meal">✎</button>
          <button type="button" class="delete-entry secondary" data-index="${index}"
            aria-label="Delete this meal">✕</button>
        </li>`,
    )
    .join("");
  document.getElementById("today-total").textContent = meals.length
    ? `Eaten ${eaten} of ${plan.target} kcal. ${Math.max(plan.target - eaten, 0)} kcal left.`
    : "";
  renderHistory();
  renderOverview();
}

function formatDay(date) {
  // Noon avoids the date shifting across time zones when the YYYY-MM-DD string is parsed.
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

// Earlier days show what was eaten and the total only: the target on those days was not saved,
// so judging them against today's target could be wrong if the goal has changed since.
function renderHistory() {
  const days = pastMealDays(currentProfile.id);
  document.getElementById("history-empty").hidden = days.length > 0;
  document.getElementById("history-list").innerHTML = days
    .map((day) => {
      const total = day.meals.reduce((sum, meal) => sum + meal.kcal, 0);
      const meals = day.meals
        .map((m) => `<li>${escapeHtml(m.mealType)}: ${describeMealFoods(m)}, ${m.kcal} kcal</li>`)
        .join("");
      return `
        <li>
          <details>
            <summary><span>${formatDay(day.date)}</span><span class="kcal">${total} kcal</span></summary>
            <ul>${meals}</ul>
          </details>
        </li>`;
    })
    .join("");
}

// ---- Diet and exercise tabs ----

function showTab(name) {
  for (const tab of ["diet", "exercise", "progress"]) {
    const selected = tab === name;
    document.getElementById(`tab-${tab}`).setAttribute("aria-selected", String(selected));
    document.getElementById(`${tab}-tab`).hidden = !selected;
  }
}

/** The summary above the tabs, so the day's numbers are visible from both Diet and Exercise. */
function renderOverview() {
  const sum = (entries) => entries.reduce((total, entry) => total + entry.kcal, 0);
  const day = dayOverview({
    target: plan.target,
    eaten: sum(todaysMeals(currentProfile.id)),
    burned: sum(todaysExercise(currentProfile.id)),
  });
  document.getElementById("overview-target").textContent = day.target;
  document.getElementById("overview-eaten").textContent = day.eaten;
  document.getElementById("overview-burned").textContent = day.burned;
  document.getElementById("overview-left").textContent = day.over ? `+${day.over}` : day.left;
  document.getElementById("overview-left-label").textContent = day.over ? "over target" : "left to eat";
  document.querySelector(".overview-left").classList.toggle("is-over", day.over > 0);
  document.getElementById("overview").hidden = false;
}

/** A small line chart of logged weights, with the goal weight as a dashed line. */
function weightChart(entries, goalKg, units) {
  if (entries.length < 2) return "";
  const width = 300;
  const height = 120;
  const pad = 10;
  const values = [...entries.map((entry) => entry.kg), goalKg];
  const low = Math.min(...values) - 0.5;
  const high = Math.max(...values) + 0.5;
  const x = (i) => pad + (i * (width - 2 * pad)) / (entries.length - 1);
  const y = (kg) => pad + ((high - kg) * (height - 2 * pad)) / (high - low);
  const points = entries.map((entry, i) => `${x(i).toFixed(1)},${y(entry.kg).toFixed(1)}`).join(" ");
  const dots = entries
    .map((entry, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(entry.kg).toFixed(1)}" r="3"></circle>`)
    .join("");
  return `
    <svg viewBox="0 0 ${width} ${height}" role="img"
      aria-label="Weight from ${formatWeight(entries[0].kg, units)} to ${formatWeight(entries[entries.length - 1].kg, units)}; goal ${formatWeight(goalKg, units)}">
      <line class="goal-line" x1="${pad}" x2="${width - pad}" y1="${y(goalKg).toFixed(1)}" y2="${y(goalKg).toFixed(1)}"></line>
      <text class="goal-label" x="${width - pad}" y="${(y(goalKg) - 4).toFixed(1)}" text-anchor="end">goal ${formatWeight(goalKg, units)}</text>
      <polyline points="${points}"></polyline>
      ${dots}
    </svg>`;
}

function progressMessage(summary, goalType, units, entryCount) {
  if (!entryCount) return `Your goal: ${goalDescription(currentProfile.goal).toLowerCase()}. Log your weight to start tracking.`;
  const goal = formatWeight(summary.goalKg, units);
  if (goalType === "maintain") {
    return summary.reached
      ? `You're within ${formatWeight(1, units)} of your starting weight. Nice and steady.`
      : `You're ${formatWeight(Math.abs(summary.changedKg), units)} ${summary.changedKg > 0 ? "above" : "below"} your ` +
          "starting weight. Small daily changes add up, so check your meals over the next few days.";
  }
  if (summary.reached) return `You reached your goal of ${goal}. Well done!`;
  return `Your goal is ${goal}. ${formatWeight(summary.leftKg, units)} to go.`;
}

function renderProgress() {
  const entries = weightLog(currentProfile.id);
  const { units, goalType, weightKg, changeKg } = currentProfile.goal;
  const summary = progressSummary({ startKg: weightKg, goalType, changeKg, entries });
  const changed = fromKg(summary.changedKg, units);
  document.getElementById("progress-start").textContent = fromKg(summary.startKg, units);
  document.getElementById("progress-latest").textContent = fromKg(summary.latestKg, units);
  document.getElementById("progress-change").textContent = goalType === "maintain" && changed > 0 ? `+${changed}` : changed;
  document.getElementById("progress-change-label").textContent =
    { lose: "lost", gain: "gained", maintain: "change" }[goalType];
  document.getElementById("progress-message").textContent = progressMessage(summary, goalType, units, entries.length);
  document.getElementById("weight-chart").innerHTML = weightChart(entries, summary.goalKg, units);
  document.getElementById("weights-empty").hidden = entries.length > 0;
  document.getElementById("weight-list").innerHTML = [...entries]
    .reverse()
    .map(
      (entry) => `
        <li>
          <span>${formatDay(entry.date)}: ${formatWeight(entry.kg, units)}</span>
          <button type="button" class="delete-entry secondary" data-date="${escapeHtml(entry.date)}"
            aria-label="Delete this weight">✕</button>
        </li>`,
    )
    .join("");
}

function renderExercise() {
  const entries = todaysExercise(currentProfile.id);
  const burned = entries.reduce((sum, entry) => sum + entry.kcal, 0);
  document.getElementById("exercise-empty").hidden = entries.length > 0;
  document.getElementById("exercise-list").innerHTML = entries
    .map(
      (entry, index) => `
        <li>
          <span>${escapeHtml(entry.name)}: ${entry.minutes} min, about ${entry.kcal} kcal</span>
          <button type="button" class="delete-entry secondary" data-index="${index}"
            aria-label="Delete this exercise">✕</button>
        </li>`,
    )
    .join("");
  document.getElementById("exercise-total").textContent = entries.length
    ? `About ${burned} kcal burned today.`
    : "";
  renderOverview();
}

function renderSuggestions({ heading, options }) {
  if (options.length === 0) return "";
  const items = options
    .map((choice) => {
      const foods = choice.items.map((item) => `${item.grams} g ${escapeHtml(item.name)}`).join(" + ");
      return `
        <li>
          <strong>${foods}</strong>
          <span class="suggestion-kcal">${choice.kcal} kcal · leaves ${Math.max(choice.leftAfter, 0)} kcal today</span>
          <span class="suggestion-note">${escapeHtml(choice.note)}</span>
        </li>`;
    })
    .join("");
  return `<div class="suggestions"><h4>${heading}</h4><ul>${items}</ul></div>`;
}

// ---- Meal form: one row per food ----

const foodRows = document.getElementById("food-rows");
const foodRowTemplate = document.getElementById("food-row-template");

const FOOD_OPTIONS =
  '<option value="">Choose a food…</option>' +
  [...new Set(FOODS.map((food) => food.group))]
    .map((group) => {
      const options = FOODS.filter((food) => food.group === group)
        .map((food) => `<option>${escapeHtml(food.name)}</option>`)
        .join("");
      return `<optgroup label="${escapeHtml(group)}">${options}</optgroup>`;
    })
    .join("") +
  `<option value="${OTHER_FOOD}">Something else…</option>`;

function updateRemoveButtons() {
  const rows = foodRows.querySelectorAll(".food-row");
  rows.forEach((row) => (row.querySelector(".remove-food").hidden = rows.length === 1));
}

/** Shows a food's photo in its row, or the empty plate when there is no photo to show. */
function showFoodPhoto(row, photo, name) {
  const image = row.querySelector(".food-photo");
  image.hidden = !photo;
  row.querySelector(".food-photo-placeholder").hidden = Boolean(photo);
  if (photo) {
    image.src = photo;
    image.alt = name;
  } else {
    image.removeAttribute("src");
    image.alt = "";
  }
}

function showSearchMessage(row, message) {
  row.querySelector(".search-area").hidden = false;
  row.querySelector(".search-status").textContent = message;
  row.querySelector(".search-results").replaceChildren();
}

function showSearchResults(row, results) {
  showSearchMessage(row, "Pick the closest match. These are mostly packaged products, so check the calories look right.");
  const list = row.querySelector(".search-results");
  for (const result of results) {
    const item = document.createElement("li");
    item.innerHTML = `
      <button type="button">
        ${result.photo ? `<img src="${escapeHtml(result.photo)}" alt="" loading="lazy" />` : ""}
        <span class="result-name">${escapeHtml(result.name)}${result.brand ? `<br /><small>${escapeHtml(result.brand)}</small>` : ""}</span>
        <span class="kcal">${result.kcalPer100g} kcal/100 g</span>
      </button>`;
    item.querySelector("img")?.addEventListener("error", (event) => event.target.remove());
    item.querySelector("button").addEventListener("click", () => {
      row.querySelector('[name="customName"]').value = result.name;
      row.querySelector('[name="customKcal"]').value = result.kcalPer100g;
      showFoodPhoto(row, result.photo, result.name);
      showSearchMessage(row, `Filled in ${result.name}: ${result.kcalPer100g} kcal per 100 g. You can still edit it.`);
    });
    list.append(item);
  }
}

// Searching runs only on request (button or Enter), because Open Food Facts limits how often it can be searched.
function setUpFoodSearch(row) {
  const nameInput = row.querySelector('[name="customName"]');
  const searchButton = row.querySelector(".search-food");

  async function search() {
    const query = nameInput.value.trim();
    if (query.length < 2) {
      showSearchMessage(row, "Type at least 2 letters of the food's name, then search.");
      return;
    }
    searchButton.disabled = true;
    showSearchMessage(row, `Searching for "${query}"…`);
    try {
      const results = await searchFoods(query);
      if (results.length) showSearchResults(row, results);
      else showSearchMessage(row, `No match for "${query}". Enter its calories per 100 g yourself below.`);
    } catch (error) {
      showSearchMessage(row, error.message);
    } finally {
      searchButton.disabled = false;
    }
  }

  searchButton.addEventListener("click", search);
  // A typed name may no longer match the photo of a picked search result.
  nameInput.addEventListener("input", () => showFoodPhoto(row, "", ""));
  nameInput.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    search();
  });
}

function addFoodRow() {
  const row = foodRowTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector(".food-photo").addEventListener("error", () => showFoodPhoto(row, "", ""));
  const select = row.querySelector("select");
  select.innerHTML = FOOD_OPTIONS;
  select.addEventListener("change", () => {
    const isOther = select.value === OTHER_FOOD;
    row.querySelectorAll(".custom-field").forEach((field) => (field.hidden = !isOther));
    if (!isOther) row.querySelector(".search-area").hidden = true;
    const food = findFood(select.value);
    showFoodPhoto(row, food?.photo, food?.name);
  });
  setUpFoodSearch(row);
  row.querySelector(".remove-food").addEventListener("click", () => {
    row.remove();
    updateRemoveButtons();
    // Row numbers in the messages shift once a row is gone, so clear them until the next check.
    showErrors("meal-errors", []);
  });
  foodRows.append(row);
  updateRemoveButtons();
  return row;
}

// The position in today's list of the meal being edited, or null when logging a new meal.
let editingMealIndex = null;

function resetMealForm() {
  editingMealIndex = null;
  document.getElementById("editing-note").hidden = true;
  document.getElementById("meal-submit").textContent = "Check this meal";
  mealForm.reset();
  mealForm.mealType.value = mealTypeForHour(new Date().getHours());
  foodRows.replaceChildren();
  addFoodRow();
}

/** Loads one of today's meals back into the form, so saving replaces it instead of adding a new one. */
function startEditingMeal(index, mealText) {
  const meal = todaysMeals(currentProfile.id)[index];
  if (!meal) return;
  resetMealForm();
  editingMealIndex = index;
  mealForm.mealType.value = meal.mealType;
  foodRows.replaceChildren();
  for (const item of mealItemsForEditing(meal)) {
    const row = addFoodRow();
    const select = row.querySelector("select");
    select.value = item.builtIn ? item.name : OTHER_FOOD;
    select.dispatchEvent(new Event("change"));
    if (!item.builtIn) {
      row.querySelector('[name="customName"]').value = item.name;
      row.querySelector('[name="customKcal"]').value = item.kcalPer100g ?? "";
    }
    row.querySelector('[name="grams"]').value = item.grams;
  }
  document.getElementById("editing-text").textContent = `Editing: ${mealText}`;
  document.getElementById("editing-note").hidden = false;
  document.getElementById("meal-submit").textContent = "Save changes";
  showErrors("meal-errors", []);
  verdictBox.hidden = true;
  mealForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Reads every food row into { food, grams } items, plus any problems to show the user. */
function readMealItems() {
  const rows = [...foodRows.querySelectorAll(".food-row")];
  const items = [];
  const problems = [];
  rows.forEach((row, index) => {
    const label = rows.length > 1 ? `Food ${index + 1}: ` : "";
    const choice = row.querySelector('[name="food"]').value;
    const grams = Number(row.querySelector('[name="grams"]').value);
    let food = findFood(choice);
    if (!choice) problems.push(`${label}Choose what you ate.`);
    if (choice === OTHER_FOOD) {
      food = {
        name: row.querySelector('[name="customName"]').value.trim(),
        kcalPer100g: Number(row.querySelector('[name="customKcal"]').value),
      };
      if (!food.name) problems.push(`${label}Enter the food's name.`);
      if (!(food.kcalPer100g > 0 && food.kcalPer100g <= 900)) {
        problems.push(`${label}Calories per 100 g must be between 1 and 900.`);
      }
    }
    if (!(grams > 0 && grams <= 3000)) problems.push(`${label}Amount must be between 1 and 3000 g.`);
    if (food) items.push({ food, grams });
  });
  return { items, problems };
}

// ---- Events ----

document.getElementById("profile-list").addEventListener("click", (event) => {
  const item = event.target.closest(".profile-item");
  if (item) openProfile(item.dataset.id);
});

document.getElementById("new-profile").addEventListener("click", startNewProfile);
document.getElementById("back-home").addEventListener("click", showHome);

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = profileForm.elements.name.value.trim();
  const goal = readGoal();
  const problems = [...(name ? [] : ["Give this profile a name."]), ...validateGoal(goal)];
  showErrors("profile-errors", problems);
  if (problems.length) return;

  if (currentProfile) {
    updateProfile(currentProfile.id, { name, goal });
    openProfile(currentProfile.id);
  } else {
    openProfile(createProfile(name, goal).id);
  }
});

profileTitle.addEventListener("click", () => showRenameForm(true));
document.getElementById("cancel-rename").addEventListener("click", () => showRenameForm(false));

renameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = renameForm.elements.name.value.trim();
  if (!name) return showErrors("rename-errors", ["Give this profile a name."]);
  updateProfile(currentProfile.id, { name });
  currentProfile = findProfile(currentProfile.id);
  profileTitle.textContent = name;
  profileForm.elements.name.value = name;
  showRenameForm(false);
});

document.getElementById("edit-goal").addEventListener("click", showGoalForm);

// Switching units rewrites what is already typed in the new units, so nothing has to be re-entered.
profileForm.elements.goalType.addEventListener("change", showGoalTypeFields);

profileForm.elements.units.addEventListener("change", () => {
  const typed = readGoal();
  setFormUnits(profileForm.elements.units.value);
  fillMeasurements(typed, formUnits);
});

document.getElementById("cancel-edit").addEventListener("click", () => {
  if (!currentProfile) return showHome();
  fillProfileForm(currentProfile);
  showErrors("profile-errors", []);
  showGoalSummary(currentProfile.goal);
});

document.getElementById("delete-profile").addEventListener("click", () => {
  if (!confirm(`Delete "${currentProfile.name}" and all of its meals, exercise, and weights? This cannot be undone.`)) return;
  deleteProfile(currentProfile.id);
  showHome();
});

document.getElementById("add-food").addEventListener("click", () => {
  addFoodRow().querySelector("select").focus();
});

mealForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const { items, problems } = readMealItems();
  showErrors("meal-errors", problems);
  if (problems.length) return;

  const mealType = mealForm.mealType.value;
  const editing = editingMealIndex !== null;
  const meals = todaysMeals(currentProfile.id);
  // When editing, the meal's old version must not count toward what was already eaten.
  const eatenSoFar = meals.reduce((sum, meal, i) => (i === editingMealIndex ? sum : sum + meal.kcal), 0);
  const { goalType } = currentProfile.goal;
  const result = judgeMeal({ items, dailyTarget: plan.target, eatenSoFar, goalType });
  const suggestions = suggestAlternatives({
    items,
    mealType,
    verdict: result.verdict,
    dailyTarget: plan.target,
    remainingBefore: plan.target - eatenSoFar,
    goalType,
  });

  verdictBox.innerHTML = `
    <div class="verdict ${result.verdict}">
      <p class="saved-note">${editing ? "✓ Changes saved." : "✓ Saved to today's meals."}</p>
      <h3>${VERDICT_TITLES[result.verdict]}</h3>
      ${result.advice.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
      ${renderSuggestions(suggestions)}
    </div>`;
  verdictBox.hidden = false;
  // On a phone the result could be off-screen; bring it into view.
  verdictBox.scrollIntoView({ behavior: "smooth", block: "start" });

  // Calories per 100 g are kept so a typed-in food can be edited later without re-entering them.
  const loggedItems = items.map(({ food, grams }) => ({ name: food.name, grams, kcalPer100g: food.kcalPer100g }));
  const meal = { mealType, items: loggedItems, kcal: result.kcal };
  if (editing) replaceTodaysMeal(currentProfile.id, editingMealIndex, meal);
  else saveTodaysMeals(currentProfile.id, [...meals, meal]);
  renderToday();
  // A logged meal leaves the form, so pressing the button again cannot save the same meal twice.
  resetMealForm();
});
document.getElementById("today-list").addEventListener("click", (event) => {
  const button = event.target.closest(".edit-entry, .delete-entry");
  if (!button) return;
  const index = Number(button.dataset.index);
  // The visible text is used so food names show as typed, not as escaped HTML.
  const mealText = button.closest("li").querySelector("span").textContent;
  if (button.classList.contains("edit-entry")) return startEditingMeal(index, mealText);
  if (!confirm(`Delete this meal?\n${mealText}`)) return;
  deleteTodaysMeal(currentProfile.id, index);
  // Positions in the list shift after a delete, so any edit in progress is dropped.
  if (editingMealIndex !== null) resetMealForm();
  // The last verdict counted this meal in "what's left today", so it may no longer be right.
  verdictBox.hidden = true;
  renderToday();
});

document.getElementById("tab-diet").addEventListener("click", () => showTab("diet"));
document.getElementById("tab-exercise").addEventListener("click", () => showTab("exercise"));
document.getElementById("tab-progress").addEventListener("click", () => showTab("progress"));

weightForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const { units } = currentProfile.goal;
  const kg = toKg(Number(weightForm.kg.value), units);
  const problems = validateWeight(kg, units);
  showErrors("weight-errors", problems);
  if (problems.length) return;
  logWeight(currentProfile.id, kg);
  const saved = document.getElementById("weight-saved");
  saved.textContent = `✓ Saved ${formatWeight(kg, units)} for today.`;
  saved.hidden = false;
  weightForm.reset();
  renderProgress();
});

document.getElementById("weight-list").addEventListener("click", (event) => {
  const button = event.target.closest(".delete-entry");
  if (!button) return;
  const entryText = button.closest("li").querySelector("span").textContent;
  if (!confirm(`Delete this weight?\n${entryText}`)) return;
  deleteWeight(currentProfile.id, button.dataset.date);
  document.getElementById("weight-saved").hidden = true;
  renderProgress();
});

exerciseForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const choice = exerciseForm.exercise.value;
  const exercise =
    choice === OTHER_EXERCISE
      ? customExercise(exerciseForm.customName.value, exerciseForm.intensity.value)
      : findExercise(choice);
  const minutes = Number(exerciseForm.minutes.value);
  const problems = validateExercise(exercise, minutes);
  showErrors("exercise-errors", problems);
  if (problems.length) return;

  const kcal = exerciseCalories(exercise, currentProfile.goal.weightKg, minutes);
  saveTodaysExercise(currentProfile.id, [...todaysExercise(currentProfile.id), { name: exercise.name, minutes, kcal }]);
  const saved = document.getElementById("exercise-saved");
  saved.textContent = `✓ Saved: ${exercise.name}, ${minutes} min, about ${kcal} kcal.`;
  saved.hidden = false;
  // Cleared like the meal form, so pressing the button again cannot save the same entry twice.
  exerciseForm.reset();
  showCustomExerciseFields();
  renderExercise();
});

exerciseForm.exercise.addEventListener("change", showCustomExerciseFields);

document.getElementById("exercise-list").addEventListener("click", (event) => {
  const button = event.target.closest(".delete-entry");
  if (!button) return;
  const entryText = button.closest("li").querySelector("span").textContent;
  if (!confirm(`Delete this exercise?\n${entryText}`)) return;
  deleteTodaysExercise(currentProfile.id, Number(button.dataset.index));
  document.getElementById("exercise-saved").hidden = true;
  renderExercise();
});

document.getElementById("cancel-meal-edit").addEventListener("click", resetMealForm);

document.getElementById("clear-today").addEventListener("click", () => {
  if (!confirm("Remove all of today's meals?")) return;
  saveTodaysMeals(currentProfile.id, []);
  verdictBox.hidden = true;
  resetMealForm();
  renderToday();
});

fillSelects();
migrateSingleGoal();
showHome();
