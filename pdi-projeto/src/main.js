import './style.css'
import * as THREE from 'three'
import { criarCapturador, iniciarWebcam } from './capture.js'
import { Jogo } from './game/game.js'
import { Espada } from './scene/blade.js'
import { criarCena } from './scene/scene.js'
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
  camera.updateMatrixWorld()

  const video = document.getElementById('webcam')
  const capturar = criarCapturador(video)
  const rastreador = new RastreadorMao()
  const painelPDI = criarVisualizacaoPDI()
  let processadorPDI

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

    criarPainelPDI()
  } catch (erro) {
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

  const liberar = () => {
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

    try {
      const quadro = capturar()
      if (processadorPDI) {
        try {
          const resultadoPDI = processadorPDI.processar(quadro, painelPDI.canvas, parametrosPDI)
          painelPDI.atualizar(resultadoPDI)
        } catch (erro) {
          console.error('Erro no processamento de imagens', erro)
          painelPDI.mostrarErro()
          processadorPDI.liberar()
          processadorPDI = null
        }
      }

      const mao = await rastreador.detectar(quadro)
      if (encerrado) return

      if (!mao) {
        espada.limpar()
        status.textContent = 'Mão não detectada'
        return
      }

      const agora = performance.now()
      if (espada.ativa && agora - ultimaDeteccao > 250) {
        espada.limpar()
      }
      ultimaDeteccao = agora
      status.textContent = 'Mão detectada'

      coordenadas.set(2 * mao.x - 1, 1 - 2 * mao.y)
      raycaster.setFromCamera(coordenadas, camera)

      if (raycaster.ray.intersectPlane(plano, posicao)) {
        espada.atualizarPosicao(posicao)
        jogo.verificarCortes(espada)
      }
    } catch (erro) {
      espada.limpar()
      console.error(erro)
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

    jogo.atualizar(dt)
    if (espada.ativa && tempo - ultimaDeteccao > 250) {
      espada.limpar()
    }

    if (!processando && tempo - ultimaInferencia >= 50) {
      ultimaInferencia = tempo
      detectarMao()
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
