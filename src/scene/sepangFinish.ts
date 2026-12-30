import { medianFinish } from './sepangMedian'
import * as T from 'three'
import { sheet, surface, clockTime, wetness, darkness } from './engine'
import { a3Plaza, lawnLamps } from './sepangGardens'
import memorial from './MY_KahKee.json'

export function promenade() {
  const m = new T.MeshStandardMaterial({ roughness: 0.94 })
  const grass = sheet('grass'),
    paving = sheet('setts'),
    road = sheet('tarmac')
  const bounds = new T.Vector4(a3Plaza.x, a3Plaza.z, a3Plaza.rx, a3Plaza.rz)
  const lamps = lawnLamps.map(({ x, z }) => new T.Vector2(x, z))
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      rain: wetness, turf: { value: grass }, stone: { value: paving }, tar: { value: road },
      court: { value: bounds }, lawnLamps: { value: lamps }, night: darkness,
      bed: { value: new T.Vector3(memorial.x, memorial.z, memorial.bed) },
    })
    s.vertexShader =
      'attribute vec2 edges; attribute float bank; varying float shore; varying vec4 grounds;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ngrounds=vec4(position.xz,edges); shore=bank*6.35;',
      )
    s.fragmentShader = medianFinish(s) + s.fragmentShader
    s.fragmentShader =
      `
      varying float shore;
      varying vec4 grounds;
      uniform float rain, night;
      uniform sampler2D turf, stone, tar;
      uniform vec4 court;
      uniform vec3 bed;
      uniform vec2 lawnLamps[${lamps.length}];

      // Fraction of a pixel covered by a strip, including both edges when
      // the joint or inlay is narrower than the projected pixel.
      float stripCoverage(float d, float radius, float pixel) {
        return clamp(.5+(radius-d)/pixel,0.,min(1.,2.*radius/pixel));
      }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 p=grounds.xy;
      float verge=grounds.z, pathEdge=grounds.w;
      vec2 aa=clamp(fwidth(grounds.zw),vec2(.018),vec2(.45));
      vec3 lawn=texture2D(turf,p/5.4).rgb * vec3(.43,.96,.34);
      float grainBed=texture2D(turf,(p.yx+1.7)/32.).g;
      lawn*=.77+grainBed*.9;
      // The near-water strip follows the signed distance to the same
      // shoreline as the swimming boundary, even on oblique triangles.
      float grassEdge=smoothstep(.06,1.65,shore+1.8*(grainBed-.24));
      vec3 setts=texture2D(stone,p/vec2(5.,3.6)).rgb;
      vec3 mud=mix(vec3(.22,.17,.105),vec3(.53,.48,.34),setts.g*1.8);
      lawn=mix(mud*(.74+.26*smoothstep(-.3,.3,shore)),lawn,grassEdge);
      plantMedian(p,grainBed,setts.g,rain,lawn,totalEmissiveRadiance);
      vec3 apron=setts*vec3(1.76,1.64,1.49);
      float along=min(-pathEdge,abs(verge-.88));
      float band=1.-smoothstep(.05,.05+max(aa.x,aa.y),abs(along-.36));
      apron*=(1.-.46*band)*(1.-.19*rain);
      vec3 asphalt=texture2D(tar,p/5.95).rgb*.68;
      float shoulder=1.-smoothstep(.64-aa.x,.64+aa.x,verge);
      float walk=max(shoulder,1.-smoothstep(-aa.y,aa.y,pathEdge));
      float kerb=(1.-smoothstep(.12-aa.x,.12+aa.x,verge));
      vec3 land=mix(lawn,apron,walk);
      land=mix(land,apron*1.28,kerb);
      diffuseColor.rgb=mix(land,asphalt,1.-smoothstep(-aa.x,aa.x,verge));

      // Both short road ends meet the entrance here. Finish the pedestrian
      // apron last so neither asphalt nor kerb lines run under the seats.
      vec2 local=p-court.xy;
      vec2 dx=dFdx(p), dy=dFdy(p);
      vec2 pixel=max(abs(dx)+abs(dy),vec2(.001));
      vec2 coverage=smoothstep(vec2(0.),min(pixel,vec2(.3)),court.zw-abs(local));
      float plaza=min(coverage.x,coverage.y);
      float stoneRoughness=0.;
      if(plaza>0.) {
        // Stagger the 1.2 x 0.8 m slabs as at Qunxian. Sample inside each
        // sett of the 5 x 5 sheet so its baked joints don't form a second grid.
        vec2 size=vec2(1.2,.8);
        vec2 course=(local+vec2(court.z-.6,0.))/size;
        vec2 tile=course;
        tile.x+=.5*mod(floor(tile.y),2.);
        vec2 cell=floor(tile), uv=fract(tile);
        vec2 stoneUV=(cell+vec2(.48,0.)+.05+.90*uv)*.2;
        float grit=textureGrad(stone,stoneUV,dx*.18/size,dy*.18/size).g;
        float detail=1.-smoothstep(.06,.5,max(pixel.x,pixel.y));
        float tint=fract(52.982*fract(dot(cell,vec2(.06711,.005837))));
        vec3 granite=mix(vec3(.49,.423,.344),vec3(.635,.575,.49),mix(.5,tint,detail));

        // Frame 38 by 24 slabs, from 0.6 m inside the entrance to just
        // short of the library steps. Only transverse joints cross the trim.
        vec2 frame=(abs(course-vec2(19.,0.))-vec2(19.,12.))*size;
        float rim=max(frame.x,frame.y);
        float span=frame.x>frame.y?pixel.x:pixel.y;
        float border=stripCoverage(abs(rim),.16,span);
        float inlay=stripCoverage(abs(rim+.32),.045,span);
        granite=mix(granite,vec3(.16,.135,.112),border);
        granite=mix(granite,vec3(.41,.18,.095),inlay);
        vec2 joint=min(uv,1.-uv)*size;
        float row=stripCoverage(joint.y,.009,pixel.y);
        float slab=max(row,stripCoverage(joint.x,.009,pixel.x));
        float cut=frame.x>frame.y?row:stripCoverage(abs(fract(course.x+.5)-.5)*size.x,.009,pixel.x);
        float grout=mix(slab,cut,max(border,inlay));
        granite*=(.79+.64*grit)*(1.-.38*detail*grout);

        // Keep the average open area of each grate at grazing angles.
        float gutter=abs(abs(local.y)-11.);
        float grate=stripCoverage(gutter,.092,pixel.y);
        float slot=abs(fract(local.x*12.5)-.5)*.08;
        float slots=mix(stripCoverage(slot,.022,pixel.x),.55,smoothstep(.014,.06,pixel.x));
        granite=mix(granite,vec3(.115,.119,.108)*(1.-.62*slots),grate);

        float runoff=1.-smoothstep(.12,1.05,gutter);
        float wet=smoothstep(.18,.4,grainBed+.14*runoff);
        granite*=1.-rain*(.19+.21*wet);
        granite*=mix(.59,1.,smoothstep(-.01,.34,length(p-bed.xy)-bed.z));
        stoneRoughness=mix(.88-.08*grit,.49-.25*wet,rain);
        diffuseColor.rgb=mix(diffuseColor.rgb,granite,plaza);
      }
      `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.97,roughnessFactor,max(walk,kerb));
      roughnessFactor=mix(roughnessFactor,stoneRoughness,plaza);
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
      #include <emissivemap_fragment>
      // Jingxian's ground-light treatment, scaled to the low garden lamps.
      if(night>0. && plaza>0.) {
        float border=length(p-bed.xy)-bed.z;
        float lightPool=.27*(1.-smoothstep(.04,2.36,border));
        for(int i=0;i<${lamps.length};++i) {
          vec2 delta=(p-lawnLamps[i])/3.1;
          float r2=dot(delta,delta);
          float cone=max(0.,1.-r2);
          lightPool+=cone*cone/(1.+6.*r2);
        }
        totalEmissiveRadiance+=plaza*night*lightPool*diffuseColor.rgb*vec3(.68,.43,.225);
      }
      `,
        )
  }
  return m
}

const finishes: Record<string, [string, number, number, number]> = {
  CampusPearl: ['campus-granite', 4.16, 3.57, 0.48],
  CampusRed: ['campus-brick', 1.91, 1.49, 0.46],
  CampusTiles: ['campus-roof', 2.16, 2.33, 0.73],
  CampusCut: ['cut', 1.63, 1.63, 0.28],
  CampusPale: ['cut', 2.86, 2.86, 0.14],
  CampusPiers: ['masonry', 3.5, 3.5, 0.32],
}
export function dressBay(m: T.MeshStandardMaterial) {
  const spec = finishes[m.name]
  if (spec) {
    surface(m, ...spec, true)
    m.color.multiplyScalar(m.name === 'CampusRed' ? 1.72 : 1.92)
  }
  if (m.name !== 'CampusGlass') return
  // The glass panels in sepang.py are boxes with metre UVs. Compute
  // blind height from the actual bay, floor and orientation. The view
  // vector shifts the interior independently of the fixed aluminium bars.
  m.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 sepangEye; varying vec2 room; varying float bay;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.);
      sepangEye=wp.xyz-cameraPosition;
      room=vec2(wp.z,1.-uv.y);
      bay=instanceMatrix[3].y;
      `,
      )
    s.fragmentShader =
      'varying vec3 sepangEye; varying vec2 room; varying float bay;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec3 ray=normalize(sepangEye);
      float blindY=room.y-ray.y*.38;
      float id=floor(room.x/2.0);
      float seed=fract(sin(dot(vec2(id,floor(bay*2.)),vec2(14.37,3.1)))*153.04);
      float openness=smoothstep(1.3,1.38,blindY+1.34*seed-.75);
      float shade=smoothstep(1.55,1.63,blindY+seed*.79);
      float slat=1.-smoothstep(.02,.14,fwidth(blindY));
      float tint=.48+.55*seed+.17*openness;
      diffuseColor.rgb=mix(diffuseColor.rgb*tint,vec3(.24,.29,.31)*
         (.68+.15*slat*sin(blindY*68.)),shade*.77);
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        totalEmissiveRadiance*=mix(.035,1.1,smoothstep(.41,.46,seed))*(1.-.54*shade);
      `,
        )
  }
}

// The lake lies in local XY before rotation. Two scales of animated
// normals preserve its surveyed outline and require no reflection pass.
export function lakeFinish() {
  const water = new T.MeshStandardMaterial({
    color: 0x286b69,
    roughness: 0.22,
    metalness: 0.27,
    side: T.DoubleSide,
    envMapIntensity: 1.2,
  })
  water.onBeforeCompile = (s) => {
    s.uniforms.ripple = { value: sheet('grass-n', 4.25, 4.25, false) }
    s.uniforms.time = clockTime
    s.uniforms.rain = wetness
    s.vertexShader = 'varying vec2 lake;\n' + s.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n lake=position.xy;',
    )
    s.fragmentShader = 'uniform sampler2D ripple; varying vec2 lake; uniform float time,rain;\n' +
      s.fragmentShader.replace('#include <normal_fragment_maps>', `
        #include <normal_fragment_maps>
        vec2 swell=texture2D(ripple,lake*vec2(.019,.048)+time*vec2(.014,-.008)).rg;
        vec2 chop=texture2D(ripple,lake.yx*vec2(.035,-.012)+time*vec2(.007,.011)).gr;
        vec2 slope=(swell+chop-1.)*(.26+.16*rain)/(1.+length(fwidth(lake)));
        normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
      `)
  }
  return water
}
