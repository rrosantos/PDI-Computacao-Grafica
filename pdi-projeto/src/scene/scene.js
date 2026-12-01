import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'

export function criarCena() {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x211b18)

  const altura = 10
  const aspect = window.innerWidth / window.innerHeight
  const camera = new THREE.OrthographicCamera(
    -altura * aspect / 2,
    altura * aspect / 2,
    altura / 2,
    -altura / 2,
    0.1,
    100
  )
  camera.position.set(0, 0, 15)

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(window.innerWidth, window.innerHeight)
  document.body.appendChild(renderer.domElement)

  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true

  const luzAmbiente = new THREE.AmbientLight(0xffffff, 1)
  scene.add(luzAmbiente)

  const luzDirecional = new THREE.DirectionalLight(0xffffff, 3)
  luzDirecional.position.set(5, 8, 10)
  scene.add(luzDirecional)

  window.addEventListener('resize', () => {
    const aspect = window.innerWidth / window.innerHeight

    camera.left = -altura * aspect / 2
    camera.right = altura * aspect / 2
    camera.updateProjectionMatrix()
    renderer.setSize(window.innerWidth, window.innerHeight)
  })

  return { scene, camera, renderer, controls }
}
