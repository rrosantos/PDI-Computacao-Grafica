import './style.css'
import * as THREE from 'three'
import { criarCapturador, iniciarWebcam } from './capture.js'
import { Jogo } from './game/game.js'
import { Espada } from './scene/blade.js'
import { criarCena } from './scene/scene.js'
import { criarMonitor } from './scene/monitor.js'
import { criarFPS, criarPainelPDI, criarVisualizacaoPDI, parametrosPDI } from './ui.js'
import { RastreadorMao } from './vision/handTracking.js'
import { carregarOpenCV, ProcessadorPDI } from './vision/opencv.js'

const status = document.getElementById('status')

async function iniciar() {
  const { scene, camera, renderer, controls } = criarCena()
  const stats = criarFPS()
  const jogo = new Jogo(scene, camera)
  const espada = new Espada(scene)

  controls.enabled = false
  controls.saveState()
  camera.updateMatrixWorld()

  const video = document.getElementById('webcam')
  const capturar = criarCapturador(video)
  const rastreador = new RastreadorMao()
  const painelPDI = criarVisualizacaoPDI()
  const indicadorMovimento = document.getElementById('movimento')
  let processadorPDI
  let monitorPDI
  let gui

  try {
    status.textContent = 'Iniciando webcam...'
    await iniciarWebcam(video)

    status.textContent = 'Carregando modelo de IA...'
    await rastreador.carregar()

    status.textContent = 'Carregando OpenCV...'
    try {
      processadorPDI = new ProcessadorPDI(await carregarOpenCV())
    } catch (erro) {
      painelPDI.mostrarErro()
      throw erro
    }

    monitorPDI = criarMonitor(scene, camera, painelPDI.canvas)
    gui = criarPainelPDI()
  } catch (erro) {
    monitorPDI?.liberar()
    gui?.destroy()
    processadorPDI?.liberar()
    rastreador.liberar()
    video.srcObject?.getTracks().forEach((track) => track.stop())
    video.srcObject = null
    throw erro
  }

  const coordenadas = new THREE.Vector2()
  const posicao = new THREE.Vector3()
  const raycaster = new THREE.Raycaster()
  const plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  let processando = false
  let tempoAnterior
  let ultimaInferencia = 0
  let ultimaDeteccao = 0
  let encerrado = false
  let maoAnterior = null
  let tempoMaoAnterior = 0
  let modoInspecao = false
  let versaoModo = 0

  const opcoes = { inspecionarCena: false }
  gui.add(opcoes, 'inspecionarCena')
    .name('Inspecionar cena 3D')
    .onChange((valor) => {
      modoInspecao = valor
      versaoModo++
      espada.limpar()
      maoAnterior = null
      tempoMaoAnterior = 0

      if (!valor) {
        // Descarta a inércia antes de restaurar a câmera fixa do jogo.
        const amortecimento = controls.enableDamping
        controls.enableDamping = false
        controls.update()
        controls.reset()
        controls.enableDamping = amortecimento
        camera.updateMatrixWorld()
      }

      controls.enabled = valor
      status.textContent = valor ? 'Modo de inspeção 3D' : 'Modo jogo'
      indicadorMovimento.textContent = valor ? 'Movimento da mão: pausado' : 'Movimento da mão: —'
    })

  const liberar = () => {
    monitorPDI.liberar()
    gui.destroy()
    processadorPDI?.liberar()
    rastreador.liberar()
  }

  window.addEventListener('pagehide', () => {
    encerrado = true
    renderer.setAnimationLoop(null)
    if (!processando) liberar()
    video.srcObject?.getTracks().forEach((track) => track.stop())
  }, { once: true })

  async function detectarMao() {
    processando = true
    const modoCaptura = versaoModo

    try {
      const quadro = capturar()
      const tempoCaptura = performance.now()
      const resultadoPDI = processadorPDI.processar(quadro, painelPDI.canvas, parametrosPDI)
      monitorPDI.atualizar()

      const mao = await rastreador.detectar(quadro)
      if (encerrado || modoInspecao || modoCaptura !== versaoModo) return

      if (!mao) {
        espada.limpar()
        maoAnterior = null
        tempoMaoAnterior = 0
        status.textContent = 'Mão não detectada'
        indicadorMovimento.textContent = 'Movimento da mão: —'
        return
      }

      if (tempoCaptura - tempoMaoAnterior > 250) {
        maoAnterior = null
        espada.limpar()
      }
      ultimaDeteccao = performance.now()

      const movimentoROI = processadorPDI.calcularMovimentoROI(mao.regiao)
      let velocidade = 0
      const temAnterior = maoAnterior !== null

      if (temAnterior) {
        const dt = (tempoCaptura - tempoMaoAnterior) / 1000
        if (dt > 0) {
          const dx = mao.x - maoAnterior.x
          const dy = mao.y - maoAnterior.y
          velocidade = Math.hypot(dx, dy) / dt
        }
      }

      maoAnterior = { x: mao.x, y: mao.y }
      tempoMaoAnterior = tempoCaptura

      const movimentoValido =
        temAnterior &&
        movimentoROI >= parametrosPDI.movimentoMinimo &&
        velocidade >= parametrosPDI.velocidadeMinima

      indicadorMovimento.textContent =
        `ROI: ${(movimentoROI * 100).toFixed(2)}% | ` +
        `Global: ${(resultadoPDI.movimento * 100).toFixed(2)}% | ` +
        `Velocidade: ${velocidade.toFixed(2)}`

      status.textContent = movimentoValido ? 'Movimento de corte válido' : 'Mão detectada'

      coordenadas.set(2 * mao.x - 1, 1 - 2 * mao.y)
      raycaster.setFromCamera(coordenadas, camera)

      if (raycaster.ray.intersectPlane(plano, posicao)) {
        espada.atualizarPosicao(posicao)
        if (movimentoValido) {
          jogo.verificarCortes(espada)
        }
      }
    } catch (erro) {
      console.error(erro)
      if (encerrado || modoInspecao || modoCaptura !== versaoModo) return
      espada.limpar()
      maoAnterior = null
      tempoMaoAnterior = 0
      indicadorMovimento.textContent = 'Movimento da mão: —'
      status.textContent = 'Erro no rastreamento'
    } finally {
      processando = false
      // A inferência precisa terminar antes de liberar o modelo e as matrizes.
      if (encerrado) liberar()
    }
  }

  renderer.setAnimationLoop((tempo) => {
    stats.begin()

    const dt = Math.max(0, Math.min((tempo - (tempoAnterior ?? tempo)) / 1000, 0.05))
    tempoAnterior = tempo

    if (!modoInspecao) {
      jogo.atualizar(dt)
      if (espada.ativa && tempo - ultimaDeteccao > 250) {
        espada.limpar()
      }

      if (!processando && tempo - ultimaInferencia >= 50) {
        ultimaInferencia = tempo
        detectarMao()
      }
    }

    controls.update()
    renderer.render(scene, camera)

    stats.end()
  })
}

iniciar().catch((erro) => {
  console.error(erro)
  status.textContent = 'Erro ao inicializar: ' + erro.message
})
