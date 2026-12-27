// B1 forecourt. Keep both 3.2 m approaches and the north–south path
// clear. Coordinates are in engine metres; s is the back of each seat.
export const boxueBenches=[
 [389,-1262.5,1],[389,-1268.5,-1],
 [389,-1299.5,1],[389,-1305.5,-1],
]
export const boxuePalms=[
 [385.4,-1250,1.07],[378.6,-1258,.94],[385.4,-1274,.98],
 [378.6,-1286,1.12],[385.4,-1293,1.06],[378.6,-1311,.93],[385.4,-1318,1.04],
]
export const boxueLights=[
 [385,-1262.5],[385,-1268.5],[385,-1299.5],[385,-1305.5],
]
export const boxueShrubs=boxueBenches.flatMap(([x,z,s])=>
 [-1.14,0,1.14].map(dx=>[x+dx,z+1.25*s]))

// Low gratings and high trunks have different clearance for the camera.
export const boxueWalls=[
 ...boxuePalms.flatMap(([x,z])=>[[x,z,1.5,1.5,0,.13],[x,z,.42,.42,0,4.3]]),
 ...boxueBenches.map(([x,z])=>[x,z,1.96,.72,0,.94]),
 ...boxueLights.map(([x,z])=>[x,z,.27,.27,0,.84]),
 ...boxueShrubs.map(([x,z])=>[x,z,1.1,1.1,0,.81]),
]
