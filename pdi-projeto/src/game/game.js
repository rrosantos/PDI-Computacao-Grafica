import { MathUtils, Vector3 } from 'three'
import { criarFruta, criarMetades, TIPOS_FRUTAS } from '../scene/fruits.js'
import { verificarColisao } from './collision.js'
import { atualizarFisica } from './physics.js'

export class Jogo {
  constructor(scene, camera) {
    this.scene = scene
    this.camera = camera
    this.frutas = []
    this.pedacos = []
    this.tempo = 0
    this.intervalo = 0.8
  }

  lancarFruta() {
    const indice = Math.floor(Math.random() * TIPOS_FRUTAS.length)
    const mesh = criarFruta(TIPOS_FRUTAS[indice])
    const largura = this.camera.right - this.camera.left
    const x = MathUtils.randFloatSpread(largura * 0.6)
    mesh.position.set(x, this.camera.bottom - 1, 0)

    const fruta = {
      mesh,
      tipo: indice,
      raio: [0.65, 0.6, 0.9, 0.8][indice],
      velocidade: new Vector3(
        -x * 0.5 + MathUtils.randFloat(-0.5, 0.5),
        MathUtils.randFloat(11, 13),
        0
      ),
      rotacao: new Vector3(
        MathUtils.randFloat(-2, 2),
        MathUtils.randFloat(-2, 2),
        MathUtils.randFloat(-2, 2)
      )
    }

    this.scene.add(mesh)
    this.frutas.push(fruta)
  }

  cortarFruta(indice) {
    const fruta = this.frutas[indice]
    const tipo = TIPOS_FRUTAS[fruta.tipo]
    const metades = criarMetades(tipo)

    // As metades esféricas vêm da direita para a esquerda.
    if (tipo !== 'banana') metades.reverse()

    metades.forEach((mesh, i) => {
      const lado = i === 0 ? -1 : 1
      mesh.position.copy(fruta.mesh.position)

      const pedaco = {
        mesh,
        velocidade: new Vector3(fruta.velocidade.x + lado * 2.5, fruta.velocidade.y + 1, 0),
        rotacao: new Vector3(lado * 2, 1, lado * 3)
      }

      this.scene.add(mesh)
      this.pedacos.push(pedaco)
    })

    this.removerFruta(indice)
  }

  removerMesh(mesh) {
    this.scene.remove(mesh)

    // O catálogo reutiliza os materiais e a geometria das sementes em outras frutas.
    mesh.traverse((objeto) => {
      if (objeto.isMesh && !objeto.geometry.userData.compartilhada) objeto.geometry.dispose()
    })
  }

  removerFruta(indice) {
    this.removerMesh(this.frutas[indice].mesh)
    this.frutas.splice(indice, 1)
  }

  atualizarPedacos(dt) {
    for (let i = this.pedacos.length - 1; i >= 0; i--) {
      const pedaco = this.pedacos[i]
      atualizarFisica(pedaco, dt)

      if (pedaco.mesh.position.y < this.camera.bottom - 2 && pedaco.velocidade.y < 0) {
        this.removerMesh(pedaco.mesh)
        this.pedacos.splice(i, 1)
      }
    }
  }

  verificarCortes(espada) {
    let cortes = 0
    for (let i = this.frutas.length - 1; i >= 0; i--) {
      if (verificarColisao(espada, this.frutas[i])) {
        this.cortarFruta(i)
        cortes++
      }
    }
    return cortes
  }

  atualizar(dt) {
    this.tempo += dt
    if (this.tempo >= this.intervalo) {
      this.lancarFruta()
      this.tempo -= this.intervalo
    }

    for (let i = this.frutas.length - 1; i >= 0; i--) {
      const fruta = this.frutas[i]
      atualizarFisica(fruta, dt)

      if (fruta.mesh.position.y < this.camera.bottom - 2 && fruta.velocidade.y < 0) {
        this.removerFruta(i)
      }
    }

    this.atualizarPedacos(dt)
  }
}
