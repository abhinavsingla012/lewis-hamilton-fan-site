import { act } from "react";
import { createRoot } from "react-dom/client";
import { LegacyVault } from "./LegacyVault";
import { TITLES } from "../data/titles";
import { ARCHIVE } from "../data/career";
import { consumeChapterStep } from "../lib/spatialInput";

jest.mock("@react-three/fiber", () => ({}));
jest.mock("./legacy/SevenCrowns", () => ({}));

let host, root;
const render = isActive => act(() => {
  root.render(<LegacyVault isActive={isActive} seasons={ARCHIVE.seasons} />);
});
const advance = direction => {
  let consumed;
  act(() => { consumed = consumeChapterStep("legacy", direction); });
  return consumed;
};

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  render(true);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  delete global.IS_REACT_ACT_ENVIRONMENT;
});

test("releases chapter navigation at both ends and when inactive", () => {
  expect(advance(-1)).toBe(false);
  for (const {year} of TITLES) {
    expect(advance(1)).toBe(true);
    expect(host.querySelector("h2").textContent).toContain(String(year));
  }
  expect(advance(1)).toBe(true);
  expect(host.querySelector("h2").textContent).toContain("THE EIGHTH");
  expect(advance(1)).toBe(false);
  expect(advance(-1)).toBe(true);
  render(false);
  expect(advance(-1)).toBe(false);
});

test("fallback cards, season strip and arrows share the same selection", () => {
  expect(host.querySelectorAll(".lv-list button")).toHaveLength(8);
  act(() => host.querySelector(".lv-list button").click());
  expect(host.querySelector("[aria-current]").textContent).toBe("08");
  act(() => host.querySelector('[data-testid="vault-year-2019"]').click());
  const right = target => act(() => {
    target.dispatchEvent(new KeyboardEvent("keydown", {key:"ArrowRight", bubbles:true}));
  });
  const input = document.createElement("input");
  host.append(input);
  right(input);
  host.className = "menu-panel";
  right(host);
  expect(host.querySelector("h2").textContent).toContain("2019");
  host.className = "";
  right(host);
  expect(host.querySelector("h2").textContent).toContain("2020");
});
