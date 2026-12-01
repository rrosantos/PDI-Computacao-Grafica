import './style.css'
import { criarCena } from './scene/scene.js'
import { criarMaca, criarLaranja, criarMelancia, criarBanana } from './scene/fruits.js'
import { criarFPS } from './ui.js'

const { scene, camera, renderer, controls } = criarCena()
const stats = criarFPS()

const maca = criarMaca()
const laranja = criarLaranja()
const melancia = criarMelancia()
const banana = criarBanana()

maca.position.x = -3.9
laranja.position.x = -1.3
melancia.position.x = 1.3
banana.position.x = 3.9

const frutas = [maca, laranja, melancia, banana]
scene.add(...frutas)

let tempoAnterior

renderer.setAnimationLoop((tempo) => {
  stats.begin()

  const dt = Math.min((tempo - (tempoAnterior ?? tempo)) / 1000, 0.05)
  tempoAnterior = tempo

  frutas.forEach((fruta) => {
    fruta.rotation.y += 0.8 * dt
  })

  controls.update()
  renderer.render(scene, camera)

  stats.end()
})
