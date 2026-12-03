import Stats from 'three/addons/libs/stats.module.js'
import GUI from 'three/addons/libs/lil-gui.module.min.js'

const INTERVALO_PREVIAS_MS = 100

export const parametrosPDI = {
  blur: 5,
  limiar: 25,
  kernel: 3,
  movimentoMinimo: 0.02,
  velocidadeMinima: 0.5
}

export function criarFPS() {
  const stats = new Stats()
  document.body.appendChild(stats.dom)
  return stats
}

export function criarPainelPDI() {
  const gui = new GUI({
    container: document.getElementById('parametros-pdi'),
    title: 'Parâmetros de processamento'
  })

  gui.add(parametrosPDI, 'blur', {
    '3 x 3': 3,
    '5 x 5': 5,
    '7 x 7': 7,
    '9 x 9': 9
  }).name('Filtro Gaussiano')

  gui.add(parametrosPDI, 'limiar', 0, 255, 1).name('Limiarização')

  gui.add(parametrosPDI, 'kernel', {
    '1 x 1': 1,
    '3 x 3': 3,
    '5 x 5': 5,
    '7 x 7': 7
  }).name('Kernel morfológico')

  gui.add(parametrosPDI, 'movimentoMinimo', 0, 0.20, 0.005).name('Movimento mínimo')
  gui.add(parametrosPDI, 'velocidadeMinima', 0, 3, 0.05).name('Velocidade mínima')

  return gui
}

export function criarVisualizacaoPDI() {
  const indicador = document.getElementById('movimento')
  const painel = document.getElementById('painel-pdi')
  const original = document.getElementById('canvas-original').getContext('2d')
  const canvases = {
    cinza: document.getElementById('canvas-cinza'),
    gaussiano: document.getElementById('canvas-gaussiano'),
    diferenca: document.getElementById('canvas-diferenca'),
    limiar: document.getElementById('canvas-limiar'),
    morfologia: document.getElementById('canvas-mascara')
  }
  let ultimaAtualizacao = -Infinity

  return {
    atualizar(quadro, processador, agora) {
      if (!painel.open) {
        ultimaAtualizacao = -Infinity
        return
      }
      if (agora - ultimaAtualizacao < INTERVALO_PREVIAS_MS) return

      original.drawImage(quadro, 0, 0)
      processador.desenharEtapas(canvases)
      ultimaAtualizacao = agora
    },
    mostrarErro() {
      indicador.textContent = 'Movimento indisponível. Erro no OpenCV. Recarregue a página para tentar novamente.'
    }
  }
}
