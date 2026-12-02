import './style.css'
import * as THREE from 'three'
import { Jogo } from './game/game.js'
import { Espada } from './scene/blade.js'
import { criarCena } from './scene/scene.js'
import { criarFPS } from './ui.js'

const { scene, camera, renderer, controls } = criarCena()
const stats = criarFPS()
const jogo = new Jogo(scene, camera)
const espada = new Espada(scene)

const canvas = renderer.domElement
const mouse = new THREE.Vector2()
const raycaster = new THREE.Raycaster()
const plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
const posicao = new THREE.Vector3()
let ultimaPosicao = 0

controls.enabled = false
camera.updateMatrixWorld()

canvas.addEventListener('pointermove', (evento) => {
  const area = canvas.getBoundingClientRect()
  mouse.set(
    ((evento.clientX - area.left) / area.width) * 2 - 1,
    1 - ((evento.clientY - area.top) / area.height) * 2
  )

  raycaster.setFromCamera(mouse, camera)
  if (raycaster.ray.intersectPlane(plano, posicao)) {
    ultimaPosicao = performance.now()
    espada.atualizarPosicao(posicao)
    jogo.verificarCortes(espada)
  }
})

canvas.addEventListener('pointerleave', () => {
  espada.limpar()
})

let tempoAnterior

renderer.setAnimationLoop((tempo) => {
  stats.begin()

  const dt = Math.min((tempo - (tempoAnterior ?? tempo)) / 1000, 0.05)
  tempoAnterior = tempo

  jogo.atualizar(dt)
  if (espada.ativa && tempo - ultimaPosicao > 120) {
    espada.limpar()
  }

  controls.update()
  renderer.render(scene, camera)

  stats.end()
})
