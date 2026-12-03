import * as tf from '@tensorflow/tfjs'
// A entrada CommonJS evita a incompatibilidade entre o módulo ESM e @mediapipe/hands no Vite.
import * as handPoseDetection from '@tensorflow-models/hand-pose-detection/dist/index.js'

export class RastreadorMao {
  constructor() {
    this.detector = null
  }

  async carregar() {
    if (this.detector) return

    await tf.setBackend('webgl')
    await tf.ready()

    this.detector = await handPoseDetection.createDetector(
      handPoseDetection.SupportedModels.MediaPipeHands,
      { runtime: 'tfjs', modelType: 'lite', maxHands: 1 }
    )
  }

  async detectar(canvas) {
    const maos = await this.detector.estimateHands(canvas, { flipHorizontal: false })
    const pontos = maos[0]?.keypoints
    const indicador = pontos?.[8]
    if (!indicador) return null

    const xs = pontos.map((ponto) => ponto.x)
    const ys = pontos.map((ponto) => ponto.y)
    const margem = 15

    const xMin = Math.max(0, Math.floor(Math.min(...xs) - margem))
    const yMin = Math.max(0, Math.floor(Math.min(...ys) - margem))
    const xMax = Math.min(canvas.width, Math.ceil(Math.max(...xs) + margem))
    const yMax = Math.min(canvas.height, Math.ceil(Math.max(...ys) + margem))
    if (xMax <= xMin || yMax <= yMin) return null

    return {
      x: indicador.x / canvas.width,
      y: indicador.y / canvas.height,
      regiao: {
        x: xMin,
        y: yMin,
        width: xMax - xMin,
        height: yMax - yMin
      }
    }
  }

  liberar() {
    this.detector?.dispose()
    this.detector = null
  }
}
