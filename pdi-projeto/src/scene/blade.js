import * as THREE from 'three'

const LARGURA_TEXTURA = 128
const ALTURA_TEXTURA = 32
const COR_ESPADA = '#4dd0e1'

const direcao = new THREE.Vector2()
const perpendicular = new THREE.Vector2()

export class Espada {
  constructor(scene, { maxPontos = 12, largura = 0.35 } = {}) {
    this.scene = scene
    this.posicao = new THREE.Vector3()
    this.anterior = new THREE.Vector3()

    this.ativa = false
    this.movimento = false
    this.pontos = []
    this.maxPontos = maxPontos
    this.largura = largura
    this.flash = 0

    // Textura dinâmica: recebe a máscara do OpenCV recortada na ROI da mão.
    this.canvasTextura = document.createElement('canvas')
    this.canvasTextura.width = LARGURA_TEXTURA
    this.canvasTextura.height = ALTURA_TEXTURA
    this.ctx = this.canvasTextura.getContext('2d')
    this.ctx.fillStyle = '#000'
    this.ctx.fillRect(0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)

    this.textura = new THREE.CanvasTexture(this.canvasTextura)
    this.textura.colorSpace = THREE.SRGBColorSpace

    // Gradientes fixos: apagam a cauda do rastro e as bordas da lâmina.
    this.gradienteComprimento = this.ctx.createLinearGradient(0, 0, LARGURA_TEXTURA, 0)
    this.gradienteComprimento.addColorStop(0, '#000')
    this.gradienteComprimento.addColorStop(1, '#fff')

    this.gradienteLargura = this.ctx.createLinearGradient(0, 0, 0, ALTURA_TEXTURA)
    this.gradienteLargura.addColorStop(0, '#000')
    this.gradienteLargura.addColorStop(0.5, '#fff')
    this.gradienteLargura.addColorStop(1, '#000')

    // Fita: dois vértices por ponto do rastro, um de cada lado.
    const geometria = new THREE.BufferGeometry()
    geometria.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(maxPontos * 2 * 3), 3)
    )
    geometria.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(maxPontos * 2 * 2), 2)
    )

    const indices = []
    for (let i = 0; i < maxPontos - 1; i++) {
      const a = i * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    geometria.setIndex(indices)
    geometria.setDrawRange(0, 0)

    const material = new THREE.MeshBasicMaterial({
      map: this.textura,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    })

    this.malha = new THREE.Mesh(geometria, material)
    this.malha.frustumCulled = false
    this.malha.renderOrder = 10
    scene.add(this.malha)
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

    this.atualizarFita()
  }

  atualizarFita() {
    const geometria = this.malha.geometry
    const posicoes = geometria.attributes.position
    const uvs = geometria.attributes.uv
    const n = this.pontos.length

    if (n < 2) {
      geometria.setDrawRange(0, 0)
      return
    }

    perpendicular.set(0, 1)

    for (let i = 0; i < n; i++) {
      const atual = this.pontos[i]
      const antes = this.pontos[Math.max(0, i - 1)]
      const depois = this.pontos[Math.min(n - 1, i + 1)]

      // A perpendicular à direção do rastro define os dois lados da fita.
      direcao.set(depois.x - antes.x, depois.y - antes.y)
      if (direcao.lengthSq() > 1e-8) {
        direcao.normalize()
        perpendicular.set(-direcao.y, direcao.x)
      }

      // t = 0 na cauda (ponto mais antigo) e t = 1 na posição atual do dedo.
      const t = i / (n - 1)
      const meiaLargura = this.largura * (0.15 + 0.85 * t) / 2

      posicoes.setXYZ(
        i * 2,
        atual.x + perpendicular.x * meiaLargura,
        atual.y + perpendicular.y * meiaLargura,
        0.1
      )
      posicoes.setXYZ(
        i * 2 + 1,
        atual.x - perpendicular.x * meiaLargura,
        atual.y - perpendicular.y * meiaLargura,
        0.1
      )
      uvs.setXY(i * 2, t, 1)
      uvs.setXY(i * 2 + 1, t, 0)
    }

    posicoes.needsUpdate = true
    uvs.needsUpdate = true
    geometria.setDrawRange(0, (n - 1) * 6)
  }

  /**
   * Redesenha os pixels da textura a partir do PDI.
   * Com mistura aditiva, preto é invisível: mão parada = espada apagada.
   */
  atualizarVisual({ roiCanvas, movimentoROI = 0, movimentoValido = false, corte = false }) {
    const ctx = this.ctx
    const intensidade = Math.min(1, movimentoROI / 0.15)

    if (corte) this.flash = 1
    else if (movimentoValido) this.flash = Math.max(this.flash, 0.5)

    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)

    // 1. Máscara da ROI (branco = pixel em movimento), tingida de ciano.
    if (roiCanvas && roiCanvas.width > 0 && roiCanvas.height > 0) {
      ctx.drawImage(roiCanvas, 0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = COR_ESPADA
      ctx.fillRect(0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)
    }

    // 2. Brilho base proporcional ao movimento na ROI.
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.08 + 0.6 * intensidade
    ctx.fillStyle = COR_ESPADA
    ctx.fillRect(0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)

    // 3. Flash branco-azulado no corte.
    if (this.flash > 0.01) {
      ctx.globalAlpha = this.flash
      ctx.fillStyle = '#e0f7fa'
      ctx.fillRect(0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)
    }
    this.flash *= 0.55

    // 4. Formato da lâmina: escurece a cauda e as bordas.
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = 1
    ctx.fillStyle = this.gradienteComprimento
    ctx.fillRect(0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)
    ctx.fillStyle = this.gradienteLargura
    ctx.fillRect(0, 0, LARGURA_TEXTURA, ALTURA_TEXTURA)

    ctx.globalCompositeOperation = 'source-over'
    this.textura.needsUpdate = true
  }

  limpar() {
    this.ativa = false
    this.movimento = false
    this.pontos = []
    this.flash = 0
    this.malha.geometry.setDrawRange(0, 0)
  }

  liberar() {
    this.scene.remove(this.malha)
    this.malha.geometry.dispose()
    this.malha.material.dispose()
    this.textura.dispose()
  }
}
