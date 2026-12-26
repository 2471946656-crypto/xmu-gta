import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { box, ball, rod, make, world, pi, level, texture } from "./world";
const black = 0x242732,
  m = 0xabb3b9,
  red = 0xb83c2c,
  skin = 0xe8af85;
export function group(parent: T.Object3D = world, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
const surface = new T.MeshStandardMaterial({ vertexColors: true });
function join(g: T.Group) {
  const list: T.BufferGeometry[] = [];
  for (let o of [...g.children])
    if (o instanceof T.Mesh) {
      o.updateMatrix();
      const geo = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone();
      geo.applyMatrix4(o.matrix);
      geo.deleteAttribute("uv");
      const n = geo.attributes.position.count,
        colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) o.material.color.toArray(colors, i * 3);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      list.push(geo);
      g.remove(o);
    }
  make(g, mergeGeometries(list)!, surface, 0, 0, 0);
}
const smudge = new T.MeshBasicMaterial({
  map: texture(64, 64, (c) => {
    let r = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    r.addColorStop(0, "#130e0ad0");
    r.addColorStop(1, "#28190c00");
    c.fillStyle = r;
    c.fillRect(0, 0, 64, 64);
  }),
  transparent: true,
  depthWrite: false,
});
export function shadow(g: T.Group, w = 1.05, d = 0.8) {
  const o = make(g, new T.PlaneGeometry(), smudge, 0, 0.016, 0, w, d);
  o.rotation.x = -pi / 2;
  o.castShadow = false;
  return o;
}
export function human(i: number, helper = false) {
  const root = group(),
    body = group(root),
    shirt = helper ? 0xc32c26 : [0x425875, 0xd4a151, 0xedece5, 0x718a81][i % 4],
    hair = i % 3 ? 0x302221 : 0x171823,
    limbs: T.Group[] = [];
  ball(body, shirt, 0, 1.15, 0, 0.229, 0.367, 0.145);
  ball(body, black, 0, 0.878, 0, 0.189, 0.134, 0.14);
  rod(body, skin, 0.078, [0, 1.37, 0], [0, 1.56, 0]);
  ball(body, skin, 0, 1.589, 0.015, 0.142, 0.176, 0.143);
  ball(body, hair, 0, 1.678, -0.016, 0.16, 0.123, 0.164);
  ball(body, hair, 0, 1.59, -0.079, 0.143, 0.143, 0.091);
  if (i % 2) ball(body, hair, 0, 1.456, -0.164, 0.11, 0.216, 0.077);
  ball(body, hair, -0.083, 1.674, 0.103, 0.082, 0.045, 0.059).rotation.z = 0.46;
  for (let s of [-1, 1]) {
    ball(body, black, s * 0.056, 1.592, 0.146, 0.013, 0.019, 0.009);
    ball(body, skin, s * 0.139, 1.567, 0, 0.022, 0.038, 0.019);
    rod(
      body,
      helper ? 0xffda86 : black,
      0.013,
      [s * 0.109, 1.42, 0.084],
      [0, 1.205, 0.157],
    );
    let leg = group(body, 0.103 * s, 0.86, 0),
      arm = group(body, 0.235 * s, 1.365, 0);
    limbs.push(leg, arm);
    rod(leg, 0x344156, 0.083, [0, 0, 0], [0, -0.38, 0.01]);
    rod(leg, 0x303d50, 0.071, [0, -0.38, 0.01], [0, -0.77, 0]);
    ball(leg, 0xe4dfd3, 0, -0.785, 0.045, 0.087, 0.072, 0.149);
    rod(arm, shirt, 0.085, [0, 0, 0], [s * 0.045, -0.22, 0]);
    ball(arm, shirt, 0, 0, 0, 0.084, 0.084, 0.084);
    rod(arm, skin, 0.052, [s * 0.043, -0.207, 0], [s * 0.062, -0.54, 0.074]);
    ball(arm, skin, s * 0.062, -0.57, 0.08, 0.054, 0.072, 0.05);
    join(arm);
    join(leg);
  }
  box(body, 0xf8ece1, 0, 1.158, 0.156, 0.09, 0.119, 0.012);
  box(body, 0x275383, 0, 1.188, 0.166, 0.085, 0.023, 0.01);
  if (!helper) ball(body, 0x493939, 0, 1.154, -0.151, 0.197, 0.25, 0.099);
  join(body);
  shadow(root);
  root.scale.setScalar(0.92 + 0.026 * (i % 4));
  return {
    root,
    pose(t: number, walking: boolean, wave = false) {
      let a = walking ? 0.47 * Math.sin(t * 8) : 0;
      body.position.y = Math.abs(a) * 0.075;
      limbs.forEach((o, j) => (o.rotation.x = j === 0 || j === 3 ? a : -a));
      limbs[1].rotation.z = wave ? -2.47 + Math.sin(t * 7) * 0.26 : 0;
    },
  };
}
export function bag() {
  let g = group();
  box(g, 0x1a7486, 0, 0.369, 0, 0.434, 0.556, 0.26);
  for (let s of [-1, 1]) {
    for (let j of [-1, 1])
      ball(g, black, s * 0.168, 0.056, j * 0.089, 0.044, 0.052, 0.036);
    rod(g, m, 0.016, [s * 0.098, 0.57, 0], [s * 0.098, 0.98, 0]);
    box(g, black, s * 0.188, 0.37, 0, 0.018, 0.55, 0.27);
  }
  for (let i = -3; i <= 3; i++)
    box(g, 0x459daa, i * 0.046, 0.37, 0, 0.017, 0.492, 0.278);
  box(g, black, 0, 0.989, 0, 0.24, 0.044, 0.04);
  box(g, 0xecc54e, 0.084, 0.837, 0, 0.074, 0.13, 0.046);
  join(g);
  shadow(g, 0.7, 0.55);
  return g;
}
export function cycle() {
  let g = group(),
    wheels: T.Group[] = [];
  for (let s of [-1, 1]) {
    const w = group(g, 0, 0.338, s * 0.55);
    wheels.push(w);
    for (let [r, c] of [
      [0.312, black],
      [0.28, m],
    ])
      make(
        w,
        new T.TorusGeometry(r, r > 0.3 ? 0.026 : 0.013, 8, 48),
        c,
        0,
        0,
        0,
      ).rotation.y = pi / 2;
    for (let i = 0; i < 24; i++)
      rod(
        w,
        m,
        0.0035,
        [0, 0, 0],
        [0, 0.28 * Math.cos((i * pi) / 12), 0.28 * Math.sin((i * pi) / 12)],
      );
    join(w);
    for (let [y, z, Y, Z] of [
      [0.34, -0.55, 0.83, -0.16],
      [0.34, -0.55, 0.34, 0],
      [0.33, 0, 0.91, -0.18],
      [0.34, 0, 0.73, 0.39],
      [0.75, -0.13, 0.79, 0.39],
      [0.34, 0.55, 1.07, 0.35],
    ])
      rod(g, red, 0.021, [s * 0.036, y, z], [s * 0.036, Y, Z]);
    rod(g, black, 0.023, [s * 0.36, 1.09, 0.24], [s * 0.16, 1.09, 0.32]);
  }
  rod(g, m, 0.023, [-0.24, 1.07, 0.33], [0.24, 1.07, 0.33]);
  ball(g, black, 0, 0.929, -0.18, 0.14, 0.053, 0.172);
  box(g, black, 0, 0.723, -0.584, 0.33, 0.031, 0.46);
  const crank = group(g, 0, 0.34, 0);
  for (let s of [-1, 1]) {
    rod(crank, m, 0.02, [0.101 * s, 0, 0], [0.101 * s, 0.16 * s, 0]);
    box(crank, black, 0.167 * s, 0.16 * s, 0, 0.15, 0.035, 0.08);
  }
  join(crank);
  join(g);
  shadow(g, 0.77, 2);
  return { g, wheels, crank };
}
export function car(color: number) {
  let g = group();
  box(g, color, 0, 0.611, 0, 1.8, 0.55, 4.26);
  box(g, 0x263745, 0, 1.089, -0.15, 1.665, 0.54, 2.36);
  box(g, color, 0, 1.392, -0.15, 1.7, 0.09, 2.44);
  for (let s of [-1, 1]) {
    for (let a of [-1, 1]) {
      rod(
        g,
        black,
        0.335,
        [s * 0.72, 0.34, a * 1.39],
        [s * 0.936, 0.34, a * 1.39],
      );
      rod(
        g,
        m,
        0.196,
        [s * 0.938, 0.34, a * 1.39],
        [s * 0.946, 0.34, a * 1.39],
      );
      rod(
        g,
        color,
        0.048,
        [s * 0.815, 0.83, -0.15 + a * 1.22],
        [s * 0.802, 1.37, -0.15 + a * 1.16],
      );
      box(
        g,
        a > 0 ? 0xfefbe2 : red,
        s * 0.624,
        0.699,
        a * 2.142,
        0.464,
        0.155,
        0.044,
      );
    }
    box(g, color, s * 0.83, 1.11, -0.25, 0.035, 0.52, 0.095);
    ball(g, color, s * 0.957, 1.006, 0.842, 0.109, 0.08, 0.089);
  }
  box(g, black, 0, 0.57, 2.15, 0.683, 0.23, 0.05);
  join(g);
  shadow(g, 3.3, 6);
  return g;
}
