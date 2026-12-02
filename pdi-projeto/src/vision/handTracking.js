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
    const indicador = maos[0]?.keypoints[8]
    if (!indicador) return null

    return {
      x: indicador.x / canvas.width,
      y: indicador.y / canvas.height
    }
  }

  liberar() {
    this.detector?.dispose()
    this.detector = null
  }
}
