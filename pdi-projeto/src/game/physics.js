const GRAVIDADE = -9.8

export function atualizarFisica(fruta, dt) {
  fruta.velocidade.y += GRAVIDADE * dt

  fruta.mesh.position.x += fruta.velocidade.x * dt
  fruta.mesh.position.y += fruta.velocidade.y * dt

  fruta.mesh.rotation.x += fruta.rotacao.x * dt
  fruta.mesh.rotation.y += fruta.rotacao.y * dt
  fruta.mesh.rotation.z += fruta.rotacao.z * dt
}
