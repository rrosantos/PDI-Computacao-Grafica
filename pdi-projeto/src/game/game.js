import { MathUtils, Vector3 } from 'three'
import { criarFruta, TIPOS_FRUTAS } from '../scene/fruits.js'
import { atualizarFisica } from './physics.js'

export class Jogo {
  constructor(scene, camera) {
    this.scene = scene
    this.camera = camera
    this.frutas = []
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

  removerFruta(indice) {
    const { mesh } = this.frutas[indice]
    this.scene.remove(mesh)

    // O catálogo reutiliza os materiais em outras frutas.
    mesh.traverse((objeto) => {
      if (objeto.isMesh) objeto.geometry.dispose()
    })
    this.frutas.splice(indice, 1)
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
  }
}
