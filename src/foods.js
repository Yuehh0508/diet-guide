// A small starter list of common foods. Calories are approximate, per 100 g as eaten (cooked).
// Each photo is from Wikimedia Commons; credits.html lists the authors and licenses.
// "tip" is advice for losing or keeping weight; "gainTip" (where given) replaces it when gaining.
// "kind" groups foods so suggestions can swap like for like (a lighter protein for a heavy one).

export const FOODS = [
  { name: "Steak (beef sirloin)", photo: "images/foods/steak.jpg", kind: "protein", kcalPer100g: 250, tip: "Steak is high in protein, which keeps you full, but it is calorie-dense. Pairing a smaller portion with vegetables makes the meal bigger for fewer calories.", gainTip: "Steak is high in protein, which helps build muscle." },
  { name: "Chicken breast", photo: "images/foods/chicken-breast.jpg", kind: "protein", kcalPer100g: 165, tip: "Chicken breast is lean protein, a good base for a cutting diet.", gainTip: "Chicken breast is good protein for building muscle." },
  { name: "Salmon", photo: "images/foods/salmon.jpg", kind: "protein", kcalPer100g: 208, tip: "Salmon has healthy fats; keep portions moderate.", gainTip: "Salmon adds protein and healthy fats, both useful when gaining." },
  { name: "Pork belly", photo: "images/foods/pork-belly.jpg", kind: "protein", kcalPer100g: 518, tip: "Pork belly is mostly fat. A leaner cut like pork loin has about a third of the calories.", gainTip: "Pork belly is calorie-dense, an easy way to eat more, but pair it with some lean protein." },
  { name: "Egg", photo: "images/foods/egg.jpg", kind: "protein", kcalPer100g: 155, tip: "Eggs are filling and high in protein. One large egg is about 50 g.", gainTip: "Eggs are cheap, easy protein for building muscle." },
  { name: "Tofu", photo: "images/foods/tofu.jpg", kind: "protein", kcalPer100g: 76, tip: "Tofu is low in calories and high in protein.", gainTip: "Tofu is protein; add rice or noodles to get enough calories." },
  { name: "White rice", photo: "images/foods/white-rice.jpg", kind: "carbs", kcalPer100g: 130, tip: "A typical bowl of rice is about 200 g. Swapping half for vegetables saves calories.", gainTip: "Rice is an easy way to add calories; a bigger bowl helps you reach your target." },
  { name: "Noodles", photo: "images/foods/noodles.jpg", kind: "carbs", kcalPer100g: 138, gainTip: "Noodles are an easy way to add calories." },
  { name: "Bread", photo: "images/foods/bread.jpg", kind: "carbs", kcalPer100g: 265, gainTip: "Bread is a quick way to add calories to any meal." },
  { name: "Potato", photo: "images/foods/potato.jpg", kind: "carbs", kcalPer100g: 87, gainTip: "Potatoes add calories and are easy to eat in bigger portions." },
  { name: "Broccoli", photo: "images/foods/broccoli.jpg", kind: "vegetable", kcalPer100g: 35, tip: "Vegetables like broccoli add volume for very few calories.", gainTip: "Vegetables are healthy but very filling; don't let them crowd out the rest of the meal." },
  { name: "Salad greens", photo: "images/foods/salad-greens.jpg", kind: "vegetable", kcalPer100g: 17, tip: "Watch the dressing: it often has more calories than the salad.", gainTip: "Salads fill you up with few calories; add protein or carbs so the meal counts toward your target." },
  { name: "Apple", photo: "images/foods/apple.jpg", kind: "fruit", kcalPer100g: 52 },
  { name: "Banana", photo: "images/foods/banana.jpg", kind: "fruit", kcalPer100g: 89, gainTip: "Bananas are an easy snack for extra calories before or after training." },
  { name: "Milk", photo: "images/foods/milk.jpg", kind: "dairy", kcalPer100g: 61, gainTip: "Milk is an easy way to drink extra calories and protein." },
  { name: "Greek yogurt (plain)", photo: "images/foods/greek-yogurt.jpg", kind: "dairy", kcalPer100g: 97, tip: "Plain Greek yogurt is high in protein. Flavored ones add sugar.", gainTip: "Greek yogurt is high in protein; adding fruit or granola adds calories." },
  { name: "Cheese pizza", photo: "images/foods/cheese-pizza.jpg", kind: "dish", kcalPer100g: 266, tip: "One slice is about 100 g." },
  { name: "Hamburger", photo: "images/foods/hamburger.jpg", kind: "dish", kcalPer100g: 254 },
  { name: "French fries", photo: "images/foods/french-fries.jpg", kind: "snack", kcalPer100g: 312, tip: "Fries are calorie-dense. A side salad or baked potato is a lighter swap." },
  { name: "Fried rice", photo: "images/foods/fried-rice.jpg", kind: "dish", kcalPer100g: 174 },
  { name: "Dumplings", photo: "images/foods/dumplings.jpg", kind: "dish", kcalPer100g: 220, tip: "Steamed dumplings are lighter than pan-fried ones." },
  { name: "Chocolate", photo: "images/foods/chocolate.jpg", kind: "snack", kcalPer100g: 546 },
];

// Where to look for a lighter swap. Snacks have no light versions in the list, so fruit stands in.
const SWAP_KIND = { snack: "fruit" };

export function swapKindFor(kind) {
  return SWAP_KIND[kind] ?? kind;
}

export function findFood(name) {
  return FOODS.find((food) => food.name === name);
}
