// Distances are in metres. Filter the fibres and aggregate before a grain
// projects below a pixel. Line paint and the frame of each hoop stay clean.
export function fieldFinish(name: string) {
  const grass = name === 'FieldTurf' || name === 'FieldDeepTurf'
  const track = name === 'FieldRubber' || name === 'FieldApron'
  if (!grass && !track && !['FieldBlue', 'CourtSage', 'FieldSand'].includes(name)) return ''
  return `
    vec2 st = courtXZ;
    float footprint = max(length(dFdx(st)),length(dFdy(st)));
    float nearGrain = 1. - smoothstep(.008, .053, footprint);
    float midGrain = 1. - smoothstep(.06, .28, footprint);
    float speck = fieldNoise(floor(st * ${grass ? 'vec2(65.,27.)' : 'vec2(55.)'})) - .5;
    float fleck = fieldNoise(floor(st * vec2(13.,19.))) - .5;
    float shade = fieldPatch(st*.53) - .5;
    ${grass ? `
      float rows = sin(62.83 * st.x + 2.3*shade);
      float tufts = fieldPatch(st*vec2(5.3,2.7)) - .5;
      diffuseColor.rgb *= vec3(.90,.95,.84) + vec3(.27,.16,.08) * shade
         + vec3(nearGrain * (.62*speck + .044*rows) + midGrain * (.33*fleck + .24*tufts));
    ` : track ? `
      // Worn racing line follows the two bends and both straights.
      vec2 oval = abs(st-vec2(138.,-112.));
      float run = length(vec2(max(oval.x-42.195,0.), oval.y))-36.5;
      float wheel = abs(fract(run/1.22)-.46);
      float polish = (1.-smoothstep(.04,.39,wheel))*step(0.,run)*step(run,9.76);
      diffuseColor.rgb *= .91 + .13*shade + .105*polish*midGrain
         + .56*speck*nearGrain + .16*fleck*midGrain;
    ` : `
      float coat = fieldPatch(st * vec2(.47,2.1));
      diffuseColor.rgb *= .97 + .13*shade + .13*(coat-.5)*midGrain
          + .48*speck*nearGrain + .13*fleck*midGrain;
    `}
  `
}

export const fieldNoise = `
float fieldNoise(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x+q.y)*q.z);
}
float fieldPatch(vec2 p) {
  vec2 i = floor(p), f = smoothstep(vec2(0.),vec2(1.),fract(p));
  return mix(mix(fieldNoise(i),fieldNoise(i+vec2(1.,0.)),f.x),
             mix(fieldNoise(i+vec2(0.,1.)),fieldNoise(i+1.),f.x),f.y);
}
`
