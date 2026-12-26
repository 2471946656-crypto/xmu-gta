import type { Object3D } from "three";

const laneClearance = 1.7, carClearance = 2.6, brake = 9;
const direction = (lane: number) => (lane ? 1 : -1);
export const crossingZ = -53;

export function createCrossing() {
  return { x: -8, direction: 1 };
}

// Decide who yields before the walker steps into each lane. A car already
// inside its stopping distance must be free to drive through the crossing.
export function stepTraffic(
  walker: ReturnType<typeof createCrossing>,
  cars: Object3D[],
  others: Object3D[],
  dt: number,
  ground: (x: number, z: number) => number = () => 0,
) {
  const next = walker.x + walker.direction * 1.6 * dt;
  const wait = cars.some(({ position, userData }, i) => {
    if (Math.abs(next - position.x) >= laneClearance) return false;
    if (Math.abs(walker.x - position.x) < laneClearance) return false;
    const ahead = (crossingZ - position.z) * direction(i);
    const stopping = (userData.speed || 0) ** 2 / (2 * brake);
    return ahead > -carClearance && ahead < carClearance + stopping;
  });
  if (!wait) {
    walker.x = Math.max(-8, Math.min(8, next));
    if (Math.abs(walker.x) === 8) walker.direction *= -1;
  }

  cars.forEach((c, i) => {
    const dir = direction(i), x = -dir * 2.81;
    let z = c.position.z;
    if (!c.userData.ready) {
      z = i ? -118 : -24;
      c.userData.ready = true;
    }
    const ahead = (crossingZ - z) * dir;
    const crossing = Math.abs(walker.x - x) < laneClearance && ahead > 0 && ahead < 7;
    const stop = crossing || others.some(
      ({ position }) =>
        Math.abs(position.x - x) < laneClearance &&
        (position.z - z) * dir > 0 &&
        (position.z - z) * dir < 7,
    );
    const speed = c.userData.speed || 0;
    c.userData.speed = stop ? Math.max(0, speed - brake * dt) : Math.min(6.5, speed + 2.2 * dt);
    z += dir * c.userData.speed * dt;
    if (z < -307) z = -8;
    if (z > -7) z = -306;
    c.position.set(x, ground(x, z), z);
    c.rotation.y = i ? 0 : Math.PI;
  });
  return !wait;
}
