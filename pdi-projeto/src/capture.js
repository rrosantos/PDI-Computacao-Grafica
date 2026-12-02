export async function iniciarWebcam(video) {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      width: 640,
      height: 480,
      facingMode: 'user'
    },
    audio: false
  })

  video.srcObject = stream
  try {
    await video.play()
  } catch (erro) {
    stream.getTracks().forEach((track) => track.stop())
    if (video.srcObject === stream) video.srcObject = null
    throw erro
  }

  return video
}

export function criarCapturador(video, largura = 320, altura = 240) {
  const canvas = document.createElement('canvas')
  canvas.width = largura
  canvas.height = altura

  const ctx = canvas.getContext('2d', { willReadFrequently: true })

  return function capturar() {
    ctx.save()
    ctx.translate(largura, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(video, 0, 0, largura, altura)
    ctx.restore()

    return canvas
  }
}
