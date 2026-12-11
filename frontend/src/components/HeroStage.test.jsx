import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { HeroStage } from "./HeroStage";
import { Nav } from "./Nav";
import { CIRCUIT_CHAPTERS } from "../data/circuitRoute";
import { LAYOUTS, ERA_CONTENT } from "../data/driverStories";

// CRA's Jest resolver predates the simple-icons/icons subpath export.
jest.mock("simple-icons/icons", () => jest.requireActual("simple-icons"), { virtual: true });

function Home() {
  const [teamTheme, setTeamTheme] = useState("ferrari");
  const [open, setOpen] = useState(false);
  return <>
    <Nav open={open} setOpen={setOpen} teamTheme={teamTheme} setTeamTheme={setTeamTheme} route={{ activeKey: "top" }} />
    <HeroStage teamTheme={teamTheme} setTeamTheme={setTeamTheme} active={!open} />
  </>;
}

let root;
const find = (selector) => document.querySelector(selector);
const click = (selector) => act(() => find(selector).click());
const press = (key) => act(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key })); });
const decode = HTMLImageElement.prototype.decode;

beforeEach(async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  HTMLImageElement.prototype.decode = () => Promise.resolve();
  jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  window.__spatialGo = jest.fn();
  root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(<Home />));
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  window.history.replaceState(null, "", "/");
  delete window.__spatialGo;
  delete global.IS_REACT_ACT_ENVIRONMENT;
  HTMLImageElement.prototype.decode = decode;
  jest.restoreAllMocks();
});

test("each era keeps a visible portrait without WebGL and has six selectable stories", () => {
  for (const team of ["mclaren", "mercedes", "ferrari"]) {
    click(`[data-team="${team}"].team-theme-button`);
    expect(find("img.hw-lewis").getAttribute("src")).toBe(LAYOUTS[team].img);
    expect(find("img.hw-lewis").style.opacity).not.toBe("0");
    expect(find("canvas.hw-lewis").hidden).toBe(true);
    expect(find(".hero-spot")).toBeNull();
    click(".hero-stories");
    expect(document.querySelectorAll(".hero-spot")).toHaveLength(6);
    for (const { id } of LAYOUTS[team].spots) {
      click(`[data-testid="hero-hotspot-${id}"]`);
      expect(find(".hero-story h1").textContent).toBe(ERA_CONTENT[team][id].title);
    }
    click('[aria-label="Next driver story"]');
    expect(find(".hero-story h1").textContent).toBe(ERA_CONTENT[team].head.title);
    press("Escape");
    expect(find(".hero-title")).toBeTruthy();
  }
});

test("era controls wrap and arrow keys leave the chapter menu alone", () => {
  press("ArrowRight");
  expect(find(".hero-poster").dataset.team).toBe("mclaren");
  click('[aria-label="Previous team era"]');
  expect(find(".hero-poster").dataset.team).toBe("ferrari");
  click(".menu-button");
  press("ArrowLeft");
  expect(find(".hero-poster").dataset.team).toBe("ferrari");
  expect(document.querySelectorAll("#chapter-menu a")).toHaveLength(CIRCUIT_CHAPTERS.length);
  click('[data-testid="navigation-world-circuits-button"]');
  expect(window.__spatialGo).toHaveBeenCalledWith("world-circuits");
  expect(window.location.pathname).toBe("/circuits");
  expect(find("#chapter-menu")).toBeNull();
});

test("the primary action opens Silverstone with its shareable URL", () => {
  click(".hero-explore");
  expect(window.location.pathname).toBe("/silverstone");
  expect(window.__spatialGo).toHaveBeenCalledWith("circuit");
});

test("a horizontal swipe changes era and a vertical scroll keeps the selected team", () => {
  const swipe = (x, y) => {
    const start = { clientX: 180, clientY: 200 };
    const end = { clientX: x, clientY: y };
    const hero = find(".hero-poster");
    act(() => {
      hero.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [start] }));
      hero.dispatchEvent(new TouchEvent("touchend", { bubbles: true, changedTouches: [end] }));
    });
  };
  swipe(210, 80);
  expect(find(".hero-poster").dataset.team).toBe("ferrari");
  swipe(60, 197);
  expect(find(".hero-poster").dataset.team).toBe("mclaren");
  swipe(320, 210);
  expect(find(".hero-poster").dataset.team).toBe("ferrari");
});
