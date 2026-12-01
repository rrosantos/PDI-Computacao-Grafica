import Stats from 'three/addons/libs/stats.module.js'

export function criarFPS() {
  const stats = new Stats()
  document.body.appendChild(stats.dom)
  return stats
}
