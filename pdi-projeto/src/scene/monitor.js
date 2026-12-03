import * as THREE from 'three'

export function criarMonitor(scene, camera, canvasMascara) {
  const textura = new THREE.CanvasTexture(canvasMascara)
  textura.colorSpace = THREE.SRGBColorSpace

  const monitor = new THREE.Group()
  const tela = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.8),
    new THREE.MeshBasicMaterial({ map: textura })
  )
  const moldura = new THREE.Mesh(
    new THREE.BoxGeometry(2.55, 1.95, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x333333 })
  )
  moldura.position.z = -0.08

  monitor.add(moldura, tela)
  scene.add(monitor)

  function posicionar() {
    monitor.position.set(camera.right - 1.5, camera.bottom + 1.3, -1)
  }

  posicionar()
  window.addEventListener('resize', posicionar)

  return {
    monitor,
    textura,
    atualizar() {
      textura.needsUpdate = true
    },
    liberar() {
      window.removeEventListener('resize', posicionar)
      scene.remove(monitor)
      textura.dispose()
      tela.geometry.dispose()
      tela.material.dispose()
      moldura.geometry.dispose()
      moldura.material.dispose()
    }
  }
}
