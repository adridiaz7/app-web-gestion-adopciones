import { h } from "../dom.js";
import { AGE_OPEN_END, AGE_STAGES, ageRangeLabel, monthsLabel, monthsToStop, stopToMonths } from "../preferences-summary.js";

/**
 * T-47 (decision of 30/11/2026, RN-205): the age as a range with two thumbs. They are two native
 * range inputs on one track, so keyboard, screen readers and touch work as usual; the arrows move
 * one stop. A thumb at its own end means no limit. The values travel in two hidden inputs, in
 * months, exactly as the selects sent them before (no change in the API).
 */
export function ageSlider(min: number | null, max: number | null, onChange: () => void): HTMLElement {
  const minValue = h("input", { type: "hidden", name: "minAgeMonths", value: min === null ? "" : String(min) });
  const maxValue = h("input", { type: "hidden", name: "maxAgeMonths", value: max === null ? "" : String(max) });
  const range = (end: "min" | "max", label: string, stop: number): HTMLInputElement =>
    h("input", { type: "range", class: `age-slider__input age-slider__input--${end}`, min: "0", max: String(AGE_OPEN_END), step: "1", value: String(stop), "aria-label": label });
  const low = range("min", "Edad mínima", monthsToStop(min, "min"));
  const high = range("max", "Edad máxima", monthsToStop(max, "max"));
  const output = h("output", { class: "age-slider__value" });
  const fill = h("span", { class: "age-slider__fill", "aria-hidden": "true" });

  const valueText = (months: number | null, end: "min" | "max"): string => (months === null ? (end === "min" ? "Sin mínimo" : "Sin máximo") : monthsLabel(months));

  const draw = (): void => {
    const lowMonths = stopToMonths(Number(low.value), "min");
    const highMonths = stopToMonths(Number(high.value), "max");
    minValue.value = lowMonths === null ? "" : String(lowMonths);
    maxValue.value = highMonths === null ? "" : String(highMonths);
    low.setAttribute("aria-valuetext", valueText(lowMonths, "min"));
    high.setAttribute("aria-valuetext", valueText(highMonths, "max"));
    output.textContent = ageRangeLabel(lowMonths, highMonths);
    // Fractions of the track; the CSS keeps the fill between the thumbs' centres.
    fill.style.setProperty("--from", String(Number(low.value) / AGE_OPEN_END));
    fill.style.setProperty("--to", String(Number(high.value) / AGE_OPEN_END));
    // On the same stop, the thumb the adopter most likely wants goes in front: on the right half,
    // the minimum (to lower it); on the left half, the maximum (to raise it). At stop 0 only the
    // maximum can move at all.
    if (low.value === high.value) {
      const rightHalf = Number(low.value) > AGE_OPEN_END / 2;
      low.classList.toggle("is-front", rightHalf);
      high.classList.toggle("is-front", !rightHalf);
    }
  };

  // The thumbs never cross; the minimum stops one short of the open end (it has no "sin tope").
  low.addEventListener("input", () => {
    low.value = String(Math.min(Number(low.value), Number(high.value), AGE_OPEN_END - 1));
    low.classList.add("is-front");
    high.classList.remove("is-front");
    draw();
    onChange();
  });
  high.addEventListener("input", () => {
    high.value = String(Math.max(Number(high.value), Number(low.value)));
    high.classList.add("is-front");
    low.classList.remove("is-front");
    draw();
    onChange();
  });
  draw();

  return h(
    "div",
    { class: "age-slider" },
    h("div", { class: "age-slider__head" }, output),
    h("div", { class: "age-slider__track" }, h("span", { class: "age-slider__rail", "aria-hidden": "true" }), fill, low, high),
    // A guide, not a filter: four equal spans, which match the stops (0–1, 1–3, 3–8 and 8 años o más).
    h("div", { class: "age-slider__stages", "aria-hidden": "true" }, ...AGE_STAGES.map((stage) => h("span", {}, stage))),
    minValue,
    maxValue,
  );
}
