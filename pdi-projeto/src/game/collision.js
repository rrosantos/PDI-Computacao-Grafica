import * as THREE from 'three'

const segmento = new THREE.Line3()
const pontoProximo = new THREE.Vector3()
const centro = new THREE.Vector3()

export function verificarColisao(espada, fruta) {
  if (!espada.ativa || !espada.movimento) {
    return false
  }

  segmento.set(espada.anterior, espada.posicao)
  fruta.mesh.getWorldPosition(centro)
  segmento.closestPointToPoint(centro, true, pontoProximo)

  const raio = fruta.raio ?? fruta.mesh.userData.raio
  const distancia = pontoProximo.distanceTo(centro)
  return distancia <= raio
}
