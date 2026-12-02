import * as THREE from 'three'

export class Espada {
  constructor(scene) {
    this.posicao = new THREE.Vector3()
    this.anterior = new THREE.Vector3()

    this.ativa = false
    this.movimento = false
    this.pontos = []
    this.maxPontos = 12

    const geometria = new THREE.BufferGeometry()
    geometria.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(this.maxPontos * 3), 3)
    )
    geometria.setDrawRange(0, 0)

    const material = new THREE.LineBasicMaterial({
      color: 0xb3e5fc,
      transparent: true,
      opacity: 0.9,
      depthTest: false
    })

    this.linha = new THREE.Line(geometria, material)
    this.linha.frustumCulled = false
    this.linha.renderOrder = 10
    scene.add(this.linha)
  }

  atualizarPosicao(posicao) {
    if (!this.ativa) {
      this.posicao.copy(posicao)
      this.anterior.copy(posicao)
      this.ativa = true
      this.movimento = false
    } else {
      this.anterior.copy(this.posicao)
      this.posicao.copy(posicao)
      this.movimento = this.anterior.distanceTo(this.posicao) > 0.02
    }

    this.pontos.push(this.posicao.clone())
    if (this.pontos.length > this.maxPontos) {
      this.pontos.shift()
    }

    this.atualizarRastro()
  }

  atualizarRastro() {
    const atributo = this.linha.geometry.attributes.position

    this.pontos.forEach((ponto, i) => {
      atributo.setXYZ(i, ponto.x, ponto.y, 0.1)
    })

    atributo.needsUpdate = true
    this.linha.geometry.setDrawRange(0, this.pontos.length)
  }

  limpar() {
    this.ativa = false
    this.movimento = false
    this.pontos = []
    this.linha.geometry.setDrawRange(0, 0)
  }
}
