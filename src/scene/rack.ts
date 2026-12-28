import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The four suitcase wheels sit at x = ±163 mm and extend another 30 mm.
// The rack top is 739 mm above the ground on a level bicycle.
export const rackWidth = .400

type Point = [number, number]
const amber = 0xe59842, trim = 0x64351d, rubber = 0x212634, steel = 0xa6b4b8

/** A closed length of flat webbing, swept around a counterclockwise
 * cross section in mm. The two narrow selvedges wrap every corner. */
function webbing(path: Point[], width: number, color: number, edge: number) {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const dye = new T.Color(color), hem = new T.Color(edge)
  const w = width / 2
  const cross = [[-w,0],[w,0],[w,2],[w-2,3],[w-3,3],[-w+3,3],[-w+2,3],[-w,2]]
  const n = cross.length
  path.forEach(([x,y], i) => {
    const [ax,ay] = path[(i+path.length-1)%path.length], [bx,by] = path[(i+1)%path.length]
    const before = new T.Vector2(y-ay,ax-x).normalize(), after = new T.Vector2(by-y,x-bx).normalize()
    const normal = new T.Vector2().addVectors(before,after).multiplyScalar(1/(1+before.dot(after)))
    cross.forEach(([z,d], j) => {
      vertices.push(x+normal.x*d,y+normal.y*d,z)
      colors.push(...(j===4 || j===5 ? dye : hem).toArray())
      const a=i*n+j, b=i*n+(j+1)%n, c=(b+n)%(path.length*n), k=(a+n)%(path.length*n)
      indices.push(a,b,k,b,c,k)
    })
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo.toNonIndexed()
}

function harness() {
  const parts: T.BufferGeometry[] = []
  function block(color:number, x:number, y:number, z:number, w:number, h:number, d:number) {
    const g = new T.BoxGeometry(w,h,d).toNonIndexed()
    g.deleteAttribute('uv')
    const rgb = new T.Color(color), values = new Float32Array(g.attributes.position.count*3)
    for (let i=0;i<values.length;i+=3) rgb.toArray(values,i)
    g.setAttribute('color',new T.BufferAttribute(values,3))
    parts.push(g.translate(x,y,z))
  }
  // Both loops pass under the carrier, outside the casters. The front
  // band runs between the combination lock and the retracted twin rail.
  const half = rackWidth*500
  for (const z of [-88,46]) {
    const rise = z<0 ? 23 : 0 // clear the boarding tag cord
    const loop:Point[] = [
      [-half,-32],[half,-32],[half+3,-29],[218,128],[218,570],[215,596],[205,614],
      [191,625],[168,631],[121,632+rise],[108,632+rise],[-120,632],[-168,631],
      [-191,625],[-205,614],[-215,596],[-218,570],[-218,128],[-half-3,-29]
    ]
    parts.push(webbing(loop,26,amber,trim).translate(0,0,z))
    for (const s of [-1,1]) {
      block(rubber,s*223,340,z,8,52,36)
      block(steel,s*228,351,z,3,6,30)
      block(steel,s*228,329,z,3,6,30)
      block(amber,s*229,340,z,3,15,22)
    }
  }
  // Circumferential keeper captures both loops below the side handle.
  const keeper:Point[] = [
    [-155,-144],[155,-144],[193,-139],[212,-130],[220,-113],
    [222,-94],[222,87],[219,114],[202,135],[175,142],[105,144],
    [-105,144],[-175,142],[-202,135],[-219,114],[-222,87],
    [-222,-94],[-220,-113],[-212,-130],[-193,-139]
  ]
  parts.push(webbing(keeper,32,rubber,amber).rotateX(Math.PI/2).translate(0,232,0))
  block(rubber,0,232,-151,72,44,10)
  block(steel,0,232,-157,41,28,4)
  block(rubber,0,232,-160,30,17,3)
  for (const s of [-1,1]) block(amber,s*29,232,-157,6,25,3)
  const geometry = mergeGeometries(parts)!
  geometry.scale(.001,.001,.001)
  return geometry
}

let geometry: T.BufferGeometry | undefined
const canvas = new T.MeshStandardMaterial({vertexColors:true,roughness:.78})

/** Parent to the case so the straps share its rack pitch and yaw. Detach
 * completely off the bike: even invisible meshes affect Box3.setFromObject. */
export function rackStraps(root:T.Object3D) {
  const mesh = new T.Mesh(geometry ??= harness(),canvas)
  mesh.name = 'RackStraps'
  mesh.castShadow = mesh.receiveShadow = true
  return (onRack:boolean) => {
    if (onRack && mesh.parent!==root) root.add(mesh)
    else if (!onRack && mesh.parent===root) root.remove(mesh)
  }
}
