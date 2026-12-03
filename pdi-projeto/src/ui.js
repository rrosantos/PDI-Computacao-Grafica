import Stats from 'three/addons/libs/stats.module.js'
import GUI from 'three/addons/libs/lil-gui.module.min.js'

export const parametrosPDI = {
  blur: 5,
  limiar: 25,
  kernel: 3,
  movimentoMinimo: 0.02
}

export function criarFPS() {
  const stats = new Stats()
  document.body.appendChild(stats.dom)
  return stats
}

export function criarPainelPDI() {
  const gui = new GUI({ title: 'Processamento de Imagens' })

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

  return gui
}

export function criarVisualizacaoPDI() {
  const indicador = document.getElementById('movimento')

  return {
    canvas: document.getElementById('canvas-mascara'),
    atualizar({ movimento }) {
      indicador.textContent = `Movimento: ${(movimento * 100).toFixed(2)}%`
    },
    mostrarErro() {
      indicador.textContent = 'Movimento indisponível. Erro no OpenCV. Recarregue a página para tentar novamente.'
    }
  }
}
