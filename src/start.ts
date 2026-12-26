// Separate entry chunks keep the two coordinate systems, WebGL contexts and
// asset lifetimes apart. Follow a normal link to release the previous scene.
if (new URLSearchParams(location.search).get('campus') === 'siming') {
  document.title = '鹭岛新生 · 思明山海'
  document.querySelector('header')!.textContent = '思明 · 山海地形'
  document.querySelector('footer')!.textContent = '正在载入五老峰与白城海岸…'
  await import('./scene/siming')
} else if (new URLSearchParams(location.search).get('campus') === 'malaysia') {
  document.title = '鹭岛新生 · 马来西亚分校'
  document.querySelector('header')!.textContent = '雪邦 · 马来西亚分校'
  document.querySelector('footer')!.textContent = '正在载入中心湖和主楼群…'
  await import('./scene/malaysia')
} else {
  await import('./game')
}
export {}
