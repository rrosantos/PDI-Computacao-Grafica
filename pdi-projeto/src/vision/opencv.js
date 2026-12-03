import cvModule from '@techstark/opencv-js'

export async function carregarOpenCV() {
  if (cvModule instanceof Promise) return await cvModule
  if (cvModule.Mat) return cvModule

  await new Promise((resolve, reject) => {
    cvModule.onRuntimeInitialized = resolve
    cvModule.onAbort = (motivo) => reject(new Error(String(motivo)))
  })

  return cvModule
}

export class ProcessadorPDI {
  constructor(cv) {
    this.cv = cv
    this.cinza = new cv.Mat()
    this.borrada = new cv.Mat()
    this.anterior = new cv.Mat()
    this.diferenca = new cv.Mat()
    this.mascara = new cv.Mat()
    this.limpa = new cv.Mat()
    this.kernel = null
    this.tamanhoKernel = 0
    this.blurAnterior = null
  }

  atualizarKernel(tamanho) {
    if (this.tamanhoKernel === tamanho) return

    const kernel = this.cv.getStructuringElement(
      this.cv.MORPH_ELLIPSE,
      new this.cv.Size(tamanho, tamanho)
    )
    this.kernel?.delete()
    this.kernel = kernel
    this.tamanhoKernel = tamanho
  }

  processar(canvas, params) {
    const cv = this.cv
    const src = cv.imread(canvas)

    try {
      cv.cvtColor(src, this.cinza, cv.COLOR_RGBA2GRAY)
      cv.GaussianBlur(this.cinza, this.borrada, new cv.Size(params.blur, params.blur), 0)

      // Reinicia a comparação se o tamanho da imagem ou o filtro mudar.
      if (this.anterior.empty() || this.anterior.rows !== src.rows ||
          this.anterior.cols !== src.cols || this.blurAnterior !== params.blur) {
        this.borrada.copyTo(this.anterior)
        this.blurAnterior = params.blur
      }

      cv.absdiff(this.borrada, this.anterior, this.diferenca)
      cv.threshold(this.diferenca, this.mascara, params.limiar, 255, cv.THRESH_BINARY)

      this.atualizarKernel(params.kernel)
      cv.morphologyEx(this.mascara, this.limpa, cv.MORPH_OPEN, this.kernel)

      const pixelsAtivos = cv.countNonZero(this.limpa)
      const totalPixels = this.limpa.rows * this.limpa.cols

      this.borrada.copyTo(this.anterior)

      return { movimento: pixelsAtivos / totalPixels, pixelsAtivos, totalPixels }
    } finally {
      src.delete()
    }
  }

  desenharEtapas({ cinza, gaussiano, diferenca, limiar, morfologia }) {
    const cv = this.cv
    cv.imshow(cinza, this.cinza)
    cv.imshow(gaussiano, this.borrada)
    cv.imshow(diferenca, this.diferenca)
    cv.imshow(limiar, this.mascara)
    cv.imshow(morfologia, this.limpa)
  }

  calcularMovimentoROI(regiao) {
    const cv = this.cv

    if (this.limpa.empty() || regiao.width <= 0 || regiao.height <= 0) {
      return 0
    }

    const retangulo = new cv.Rect(regiao.x, regiao.y, regiao.width, regiao.height)
    const roi = this.limpa.roi(retangulo)

    try {
      const pixelsAtivos = cv.countNonZero(roi)
      const totalPixels = roi.rows * roi.cols

      return pixelsAtivos / totalPixels
    } finally {
      roi.delete()
    }
  }

  // Desenha só a parte da máscara dentro da ROI da mão (usada na textura da espada).
  desenharROI(regiao, canvasDestino) {
    const cv = this.cv

    if (this.limpa.empty() || regiao.width <= 0 || regiao.height <= 0) {
      return false
    }

    const retangulo = new cv.Rect(regiao.x, regiao.y, regiao.width, regiao.height)
    const roi = this.limpa.roi(retangulo)

    try {
      cv.imshow(canvasDestino, roi)
      return true
    } finally {
      roi.delete()
    }
  }

  liberar() {
    this.cinza.delete()
    this.borrada.delete()
    this.anterior.delete()
    this.diferenca.delete()
    this.mascara.delete()
    this.limpa.delete()
    this.kernel?.delete()
  }
}
