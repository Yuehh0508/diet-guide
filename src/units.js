// Metric or U.S. units, chosen per profile. Everything is stored in kg and cm; these helpers
// convert only for what the user types and reads. Profiles saved before units existed are metric.

const KG_PER_LB = 0.45359237;
const CM_PER_INCH = 2.54;

function roundTenth(value) {
  return Math.round(value * 10) / 10;
}

export function isUs(units) {
  return units === "us";
}

export function weightUnit(units) {
  return isUs(units) ? "lb" : "kg";
}

/** A typed weight (kg or lb) as kg. */
export function toKg(value, units) {
  return isUs(units) ? value * KG_PER_LB : value;
}

/** A stored kg value in the profile's unit, rounded to 0.1. */
export function fromKg(kg, units) {
  return roundTenth(isUs(units) ? kg / KG_PER_LB : kg);
}

export function formatWeight(kg, units) {
  return `${fromKg(kg, units)} ${weightUnit(units)}`;
}

export function cmToFeetInches(cm) {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}

export function feetInchesToCm(feet, inches) {
  return (feet * 12 + inches) * CM_PER_INCH;
}

export function formatHeight(cm, units) {
  if (!isUs(units)) return `${roundTenth(cm)} cm`;
  const { feet, inches } = cmToFeetInches(cm);
  return `${feet} ft ${inches} in`;
}
