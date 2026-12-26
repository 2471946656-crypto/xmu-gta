// Short filtered noise bursts for footsteps, tire hiss and brake friction.
let ctx: AudioContext | undefined,
  noise: AudioBuffer,
  beat = 0;
function start() {
  if (ctx) {
    void ctx.resume();
    return;
  }
  ctx = new AudioContext();
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
}
window.addEventListener("keydown", start, { once: true });
window.addEventListener("pointerdown", start, { once: true });
function burst(volume: number, hz: number, duration: number) {
  if (!ctx || ctx.state !== "running") return;
  const src = ctx.createBufferSource(),
    gain = ctx.createGain(),
    filter = ctx.createBiquadFilter(),
    t = ctx.currentTime;
  src.buffer = noise;
  filter.type = "lowpass";
  filter.frequency.value = hz;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t, Math.random() * 0.4);
  src.stop(t + duration);
}
export function travel(
  dt: number,
  speed: number,
  mounted: boolean,
  wet: boolean,
  braking: boolean,
) {
  if (speed < 0.2) return;
  beat += dt * speed;
  if (beat < (mounted ? 0.82 : speed > 3 ? 1.15 : 0.78)) return;
  beat = 0;
  if (mounted) burst(braking ? 0.088 : 0.031, braking ? 2700 : 960, 0.36);
  else {
    burst(0.27, 300, 0.167);
    burst(0.046, wet ? 3100 : 1180, 0.105);
  }
}

// Edge-triggered by the same axle samples used for pitch. Do not retrigger at rest.
export function contact(hit: number, seam: number, gain = 1) {
  if (hit > 0) burst(gain * (.18 + .38 * hit), 185, .19);
  else if (seam > 0) burst(gain * .034 * seam, 620, .052);
}
