import type { Object3D } from "three";

const laneClearance = 1.7, carClearance = 2.6, brake = 9, lookAhead = 7;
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
  others: { position: { x: number; z: number } }[],
  dt: number,
  ground: (x: number, z: number) => number = () => 0,
  riders: { position: { x: number; z: number }; speed: number }[] = [],
) {
  const next = walker.x + walker.direction * 1.6 * dt;
  const wait = cars.some(({ position, userData }, i) => {
    if (Math.abs(next - position.x) >= laneClearance) return false;
    if (Math.abs(walker.x - position.x) < laneClearance) return false;
    const ahead = (crossingZ - position.z) * direction(i);
    const stopping = (userData.speed || 0) ** 2 / (2 * brake);
    return ahead > -carClearance && ahead < carClearance + stopping;
  });
  // Reserve the kerbside lane before entering it. A rider already on the
  // stripes must clear them before the walker can take the right of way.
  const waitForBike = riders.some(({position, speed}) => {
    if (Math.abs(next - position.x) >= 1.23 || Math.abs(walker.x - position.x) < 1.23)
      return false;
    const gap = (position.z - crossingZ) * Math.sign(position.x);
    return gap > -1.9 && gap < 1.95 + speed * speed / 8.4;
  });
  if (!wait && !waitForBike) {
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
    const crossing = Math.abs(walker.x - x) < laneClearance && ahead > 0 && ahead < lookAhead;
    const occupied = (at: number, behind: number) => others.some(({ position }) => {
      const gap = (position.z - at) * dir;
      return Math.abs(position.x - x) < laneClearance && gap > -behind && gap < lookAhead;
    });
    // Slow down before the loop if the destination would place the car
    // over a road user or leave too little room to brake after re-entry.
    const exit = i ? -7 : -307, entry = i ? -306 : -8;
    const blockedEntry = (exit - z) * dir < lookAhead && occupied(entry, carClearance);
    const stop = crossing || blockedEntry || occupied(z, 0);
    const speed = c.userData.speed || 0;
    c.userData.speed = stop ? Math.max(0, speed - brake * dt) : Math.min(6.5, speed + 2.2 * dt);
    z += dir * c.userData.speed * dt;
    if ((z - exit) * dir > 0) {
      // A late arrival can still block the entry after braking has begun.
      z = blockedEntry ? exit : entry;
      if (blockedEntry) c.userData.speed = 0;
    }
    c.position.set(x, ground(x, z), z);
    c.rotation.y = i ? 0 : Math.PI;
  });
  return !wait && !waitForBike;
}
