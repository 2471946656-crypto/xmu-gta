import assert from "node:assert/strict";
import test from "node:test";
import { Group } from "three";
import { createCrossing, crossingZ, stepTraffic } from "../src/scene/npcCrossing.ts";

function traffic() {
  const cars = [new Group(), new Group()];
  const walker = createCrossing();
  stepTraffic(walker, cars, [], 0);
  return { cars, walker };
}

for (const lane of [0, 1]) {
  const dir = lane ? 1 : -1;
  const dt = 1 / 60;
  function encounter(distance, speed) {
    const { cars, walker } = traffic();
    const car = cars[lane];
    car.position.z = crossingZ - dir * distance;
    car.userData.speed = speed;
    walker.direction = dir;
    walker.x = car.position.x - dir * 1.71;
    return { cars, walker, car };
  }

  test(`lane ${lane}: wait for a close car, then walk behind its rear bumper`, () => {
    const { cars, walker, car } = encounter(4, 6.5);
    const start = walker.x;
    for (let i = 0; i < 90; i++) {
      const clear = (car.position.z - crossingZ) * dir >= 2.6;
      assert.equal(stepTraffic(walker, cars, [], dt), clear);
      if (!clear) assert.equal(walker.x, start);
      assert.equal(car.userData.speed, 6.5);
    }
    assert.ok((walker.x - start) * dir > 0.5);
  });

  test(`lane ${lane}: a car with room to brake yields and restarts`, () => {
    const { cars, walker, car } = encounter(5.1, 6.5);
    for (let i = 0; i < 120; i++) {
      assert.ok(stepTraffic(walker, cars, [], dt));
      assert.ok((crossingZ - car.position.z) * dir >= 2.6);
    }
    assert.equal(car.userData.speed, 0);
    for (let i = 0; i < 60; i++) stepTraffic(walker, cars, [], dt);
    assert.ok(car.userData.speed > 0);
  });

  test(`lane ${lane}: a player holding a car on the crossing can release it`, () => {
    const { cars, walker, car } = encounter(0, 0);
    const player = new Group();
    player.position.copy(car.position);
    player.position.z += dir * 3;
    for (let i = 0; i < 90; i++) assert.equal(stepTraffic(walker, cars, [player], dt), false);
    assert.equal(car.position.z, crossingZ);
    for (let i = 0; i < 180; i++) stepTraffic(walker, cars, [], dt);
    assert.ok((walker.x - car.position.x) * dir > 0);
  });
}

test("ten minutes of two-way traffic including wraparound at each frame rate", () => {
  for (const fps of [20, 30, 60, 144]) {
    const { walker, cars } = traffic();
    let turns = 0;
    for (let frame = 0; frame < fps * 600; frame++) {
      const previous = walker.direction;
      stepTraffic(walker, cars, [], 1 / fps);
      if (walker.direction !== previous) turns++;
      for (const { position } of cars) {
        assert.ok(Math.abs(position.x - walker.x) >= 1.7 || Math.abs(position.z - crossingZ) >= 2.6);
      }
    }
    assert.ok(turns >= 50, "walker keeps crossing");
  }
});
