// Separate entry chunks keep the two coordinate systems, WebGL contexts and
// asset lifetimes apart. Follow a normal link to release the previous scene.
if (new URLSearchParams(location.search).get('campus') === 'siming') {
  document.title = '鹭岛新生 · 思明山海'
  document.querySelector('header')!.textContent = '思明 · 山海地形'
  document.querySelector('footer')!.textContent = '正在载入五老峰与白城海岸…'
  await import('./scene/siming')
} else {
  await import('./game')
  const link = document.createElement('a')
  link.href = '?campus=siming'
  link.textContent = '思明 · 地形漫游 ↗'
  link.title = '进入独立地形预览，按 K 可先保存翔安进度'
  link.style.cssText =
    'position:absolute;right:3%;bottom:5%;background:#101e29ca;color:white;padding:8px 12px;border-radius:5px;text-decoration:none;pointer-events:auto'
  link.onclick = () => confirm('将离开翔安，未保存的进度会丢失。继续前往思明？（按 K 可先保存）')
  document.querySelector('main')!.append(link)
}
export {}
