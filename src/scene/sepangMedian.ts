import type { WebGLProgramParametersWithUniforms } from 'three'
import { darkness } from './engine'
import { median } from './sepangGardens'

export function medianFinish(shader: WebGLProgramParametersWithUniforms) {
  shader.uniforms.medianNight = darkness
  return `
    uniform float medianNight;
    void plantMedian(vec2 p, float grainBed, float stoneTint, float wet,
                     inout vec3 lawn, inout vec3 emission) {
      // Fold the approach onto one bed. The flush gravel edge follows
      // the existing graded turf, with no coplanar geometry or new pass.
      vec2 centre=p-vec2(${median.x},${median.z});
      float pixel=clamp(dot(fwidth(p),vec2(.5)),.012,.35);
      if(abs(centre.x)<19. && abs(centre.y)<9.) {
        vec2 axis=vec2(${Math.cos(median.angle)},${Math.sin(median.angle)});
        vec2 bed=abs(vec2(dot(centre,axis),dot(centre,vec2(-axis.y,axis.x))))-vec2(${median.along},${median.across});
        vec2 radii=vec2(${median.length},${median.width});
        vec2 q=bed/radii;
        float edge=(dot(q,q)-1.)/max(2.*length(q/radii),.1);
        // Reuse the grass and stone samples already taken for the verge.
        float fleck=lawn.g;
        vec3 mulch=vec3(.089,.044,.024)*(.22+1.2*grainBed+2.2*fleck);
        vec3 gravel=vec3(.47,.39,.29)*(.39+1.9*stoneTint+.4*fleck);
        vec3 border=mix(mulch,gravel,smoothstep(-.15-pixel,-.15+pixel,edge));
        lawn=mix(border*(1.-.22*wet),lawn,smoothstep(-pixel,pixel,edge));
        if(medianNight>0.) {
          vec2 delta=(bed-vec2(${median.lamp},0.))/2.9;
          float r2=dot(delta,delta), pool=max(0.,1.-r2);
          float spill=pool*pool*(.66+.74*exp(-9.*r2));
          emission+=medianNight*vec3(.74,.36,.15)*spill*(lawn+vec3(.09,.022,.03));
        }
      }
    }
  `
}
