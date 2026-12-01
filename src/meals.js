// Turning a saved meal back into form rows for editing. Pure functions, no DOM.

import { findFood } from "./foods.js";

/**
 * The foods of a saved meal as { name, grams, kcalPer100g, builtIn }. Built-in foods use the list's
 * calories. Typed-in foods use the calories saved with them; meals saved before that was stored
 * only have a total, which can be split back only when the meal had a single food (else null).
 */
export function mealItemsForEditing(meal) {
  // Meals logged before multi-food meals have a single foodName and grams instead of items.
  const items = meal.items ?? [{ name: meal.foodName, grams: meal.grams }];
  return items.map((item) => {
    const food = findFood(item.name);
    if (food) return { name: item.name, grams: item.grams, kcalPer100g: food.kcalPer100g, builtIn: true };
    let kcalPer100g = item.kcalPer100g ?? null;
    if (kcalPer100g === null && items.length === 1 && item.grams > 0) {
      kcalPer100g = Math.round((meal.kcal * 100) / item.grams);
    }
    return { name: item.name, grams: item.grams, kcalPer100g, builtIn: false };
  });
}
