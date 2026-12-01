// Built-in exercises with MET values (how many times resting energy use the activity takes),
// approximate figures from the Compendium of Physical Activities. Pure functions, no DOM.

export const EXERCISES = [
  { group: "Cardio", name: "Walking (leisurely)", met: 3.0 },
  { group: "Cardio", name: "Brisk walking", met: 4.3 },
  { group: "Cardio", name: "Jogging", met: 7.0 },
  { group: "Cardio", name: "Running (moderate pace)", met: 8.3 },
  { group: "Cardio", name: "Running (fast pace)", met: 9.8 },
  { group: "Cardio", name: "Cycling (leisurely)", met: 4.0 },
  { group: "Cardio", name: "Cycling (moderate)", met: 6.8 },
  { group: "Cardio", name: "Cycling (fast)", met: 10.0 },
  { group: "Cardio", name: "Stationary bike", met: 6.8 },
  { group: "Cardio", name: "Spinning class", met: 8.5 },
  { group: "Cardio", name: "Swimming (easy)", met: 5.8 },
  { group: "Cardio", name: "Swimming (fast laps)", met: 9.8 },
  { group: "Cardio", name: "Elliptical", met: 5.0 },
  { group: "Cardio", name: "Rowing machine", met: 7.0 },
  { group: "Cardio", name: "Stair climbing", met: 8.8 },
  { group: "Cardio", name: "Jump rope", met: 11.8 },
  { group: "Cardio", name: "Aerobics class", met: 7.3 },
  { group: "Cardio", name: "HIIT workout", met: 8.0 },
  { group: "Strength", name: "Weight training", met: 5.0 },
  { group: "Strength", name: "Bodyweight exercises (push-ups, squats)", met: 3.8 },
  { group: "Strength", name: "Circuit training", met: 8.0 },
  { group: "Strength", name: "Pilates", met: 3.0 },
  { group: "Strength", name: "Stretching", met: 2.3 },
  { group: "Sports", name: "Basketball", met: 6.5 },
  { group: "Sports", name: "Soccer", met: 7.0 },
  { group: "Sports", name: "Tennis", met: 7.3 },
  { group: "Sports", name: "Badminton", met: 5.5 },
  { group: "Sports", name: "Table tennis", met: 4.0 },
  { group: "Sports", name: "Volleyball", met: 4.0 },
  { group: "Sports", name: "Baseball or softball", met: 5.0 },
  { group: "Sports", name: "Golf (walking)", met: 4.8 },
  { group: "Sports", name: "Boxing (bag work)", met: 5.5 },
  { group: "Sports", name: "Martial arts", met: 5.3 },
  { group: "Sports", name: "Frisbee", met: 3.0 },
  { group: "Other", name: "Yoga", met: 2.5 },
  { group: "Other", name: "Tai chi", met: 3.0 },
  { group: "Other", name: "Dancing", met: 5.0 },
  { group: "Other", name: "Hiking", met: 6.0 },
  { group: "Other", name: "Rock climbing", met: 5.8 },
  { group: "Other", name: "Skiing (downhill)", met: 5.3 },
  { group: "Other", name: "Ice skating", met: 7.0 },
  { group: "Other", name: "Skateboarding", met: 5.0 },
  { group: "Other", name: "Kayaking", met: 5.0 },
  { group: "Other", name: "Gardening", met: 3.8 },
  { group: "Other", name: "House cleaning", met: 3.3 },
];

// For exercises not in the list: a rough MET from how hard it felt.
export const INTENSITIES = {
  light: { label: "Light (easy to talk)", met: 3.0 },
  moderate: { label: "Moderate (a bit out of breath)", met: 5.0 },
  vigorous: { label: "Vigorous (hard to talk)", met: 8.0 },
};

const MAX_MINUTES = 600;

/** An exercise the user named themselves, estimated from its intensity (light, moderate, or vigorous). */
export function customExercise(name, intensity) {
  const trimmed = name.trim();
  return { name: trimmed && intensity ? `${trimmed} (${intensity})` : trimmed, met: INTENSITIES[intensity]?.met, custom: true };
}

export function findExercise(name) {
  return EXERCISES.find((exercise) => exercise.name === name);
}

/** Approximate kcal burned: MET × body weight (kg) × hours. */
export function exerciseCalories(exercise, weightKg, minutes) {
  return Math.round(exercise.met * weightKg * (minutes / 60));
}

/** Returns a list of human-readable problems (empty if the entry is fine). */
export function validateExercise(exercise, minutes) {
  const problems = [];
  if (!exercise) problems.push("Choose an exercise.");
  else if (exercise.custom) {
    if (!exercise.name) problems.push("Enter the exercise's name.");
    if (!exercise.met) problems.push("Choose how hard it was.");
  }
  if (!(minutes >= 1 && minutes <= MAX_MINUTES)) problems.push(`Minutes must be between 1 and ${MAX_MINUTES}.`);
  return problems;
}
