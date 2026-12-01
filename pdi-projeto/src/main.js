import './style.css'
import { Jogo } from './game/game.js'
import { criarCena } from './scene/scene.js'
import { criarFPS } from './ui.js'

const { scene, camera, renderer, controls } = criarCena()
const stats = criarFPS()
const jogo = new Jogo(scene, camera)

let tempoAnterior

renderer.setAnimationLoop((tempo) => {
  stats.begin()

  const dt = Math.min((tempo - (tempoAnterior ?? tempo)) / 1000, 0.05)
  tempoAnterior = tempo

  jogo.atualizar(dt)
  controls.update()
  renderer.render(scene, camera)

  stats.end()
})
