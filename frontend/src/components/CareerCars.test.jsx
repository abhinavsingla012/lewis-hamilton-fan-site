import { act } from "react";
import { createRoot } from "react-dom/client";
import { CareerCars } from "./CareerCars";
import { ARCHIVE } from "../data/career";

let host, root;
const render = isActive => act(() => {
  root.render(<CareerCars isActive={isActive} seasons={ARCHIVE.seasons} />);
});
const get = id => host.querySelector(`[data-testid="cars-${id}"]`);
const key = value => act(() => {
  window.dispatchEvent(new KeyboardEvent("keydown", { key: value }));
});

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  root = createRoot(host);
  render(true);
});

afterEach(() => {
  act(() => root.unmount());
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test("year selection keeps the photo, engineering details and results in sync", () => {
  act(() => host.querySelector('[aria-pressed="false"]').click());
  act(() => get("select-2020-button").click());
  expect(get("active-power-unit").textContent).toContain("M11");
  expect(get("active-image").alt).toContain("W11");
  expect(get("active-win-rate").textContent).toContain("69%");
  act(() => get("next-button").click());
  expect(get("active-power-unit").textContent).toContain("Ferrari");
  expect(get("active-win-rate").textContent).toContain("0%");
  expect(get("next-button").disabled).toBe(true);
});

test("keys stay within the collection and only work in the open chapter", () => {
  key("ArrowLeft");
  expect(get("previous-button").disabled).toBe(true);
  key("ArrowRight");
  expect(get("select-2008-button").getAttribute("aria-current")).toBe("step");
  render(false);
  key("ArrowRight");
  expect(get("active-model").textContent).toBe("MP4-23");
});

test("each archive car has a distinct studio configuration and a photo fallback", () => {
  const { models } = require("./cars/models");
  const { careerCars } = require("../data/careerCars");
  expect(Object.keys(models).sort()).toEqual(careerCars.map(car => car.id).sort());
  expect(new Set(Object.values(models).map(model => JSON.stringify(model))).size).toBe(careerCars.length);
  for (const car of careerCars) {
    const button = get(`select-${car.year}-button`);
    const thumbnail = button.querySelector("img");
    expect(thumbnail.getAttribute("src")).toBe(`/images/cars/studio/${car.id}.webp`);
    expect(thumbnail.width / thumbnail.height).toBe(2.4);
    act(() => button.click());
    expect(button.getAttribute("aria-current")).toBe("step");
    expect(get("active-image").getAttribute("src")).toBe(car.image);
    expect(get("active-photo-credit").getAttribute("href")).toBe(car.source);
  }
});

test("the performance meters use the selected season's starts as their scale", () => {
  for (const year of [2007, 2020, 2025]) {
    act(() => get(`select-${year}-button`).click());
    const season = ARCHIVE.seasons.find(entry => entry.year === year);
    for (const key of ["wins", "podiums", "poles"]) {
      const meter = get(`active-${key}`).querySelector("meter");
      expect(meter.max).toBe(season.races);
      expect(meter.value).toBe(season[key]);
    }
  }
});
