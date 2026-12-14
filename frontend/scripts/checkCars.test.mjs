import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildCar } from "../src/components/cars/buildCar.js";
import { powertrain } from "../src/components/cars/powertrain.js";
import { prepareVisibility } from "../src/components/cars/studioLighting.js";
import { careerCars } from "../src/data/careerCars.js";
import { studioAspect } from "../src/components/cars/studioCamera.js";

for (const car of careerCars) test(car.model, () => {
  const model = buildCar(car, {panel:()=>({}),decal:()=>({transparent:true})});
  const engine = powertrain(car);
  const apply = prepareVisibility(model);
  const bytes = readFileSync(new URL(`../public/images/cars/lighting/${car.id}.bin`,import.meta.url));
  const fallback = model.children.filter(m => m.name === "fallback-shadow");
  assert.equal(fallback.length,5);
  assert.equal(apply(bytes.subarray(1)),false);
  assert.ok(fallback.every(m => m.visible));
  assert.ok(apply(bytes));
  assert.ok(fallback.every(m => !m.visible));
  assert.ok(model.children.some(m => m.name === "bodywork"));
  assert.ok(engine.children.length > 0);
  for (const mesh of [...model.children,...engine.children]) {
    for (const attr of Object.values(mesh.geometry.attributes)) {
      assert.ok(attr.array.every(Number.isFinite), "non-finite mesh data");
    }
    mesh.geometry.computeBoundingBox();
    assert.ok(!mesh.geometry.boundingBox.isEmpty());
  }
});

test("Cycles portraits match the live camera aspect", () => {
  for (const {id} of careerCars) {
    const image = readFileSync(new URL(`../public/images/cars/studio/${id}.webp`,import.meta.url));
    assert.equal(image.toString("ascii",8,16),"WEBPVP8 ",id);
    assert.equal(image.readUInt32LE(4)+8,image.length,id);
    assert.equal(image.readUInt16LE(26),1824,id);
    assert.equal(image.readUInt16LE(26)/image.readUInt16LE(28),studioAspect,id);
  }
});
