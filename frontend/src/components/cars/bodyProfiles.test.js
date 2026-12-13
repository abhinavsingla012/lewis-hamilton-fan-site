import { bodyProfile } from "./bodyProfiles";
import { models } from "./models";
import { careerCars } from "../../data/careerCars";

test("all seven chassis have distinct shapes and valid cross sections", () => {
  const profiles = careerCars.map(({id}) => bodyProfile(id,models[id]));
  for (const key of ["nose","cover","pod"]) {
    const curves = profiles.map(profile => key === "pod" ? profile.pod(1) : profile[key]);
    expect(new Set(curves.map(rows => JSON.stringify(rows))).size).toBe(careerCars.length);
    for (const rows of curves) {
      rows.forEach(([x,y,h,w],index) => {
        expect([x,y,h,w].every(Number.isFinite)).toBe(true);
        if (index) expect(x).toBeGreaterThan(rows[index-1][0]);
        expect(Math.min(h,w)).toBeGreaterThan(0);
      });
    }
  }
  for (const shape of profiles) {
    expect(shape.pod(-1)).toEqual(shape.pod(1).map(([x,y,h,w,z])=>[x,y,h,w,-z]));
  }
});
