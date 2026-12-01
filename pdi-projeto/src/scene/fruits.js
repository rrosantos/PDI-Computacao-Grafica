import * as THREE from 'three';

/* ------------------------------------------------------------------ */
/* Funções auxiliares                                                  */
/* ------------------------------------------------------------------ */

// Cache de materiais: frutas com a mesma cor compartilham o material,
// evitando criar centenas de materiais iguais durante o jogo.
// Atenção: se for alterar um material de uma fruta específica (ex.: fade
// ao cortar), clone-o antes: mesh.material = mesh.material.clone().
const cacheMateriais = new Map();

function obterMaterial(cor, opcoes = {}) {
    const chave = `${cor}|${opcoes.vertexColors ? 1 : 0}|${opcoes.side ?? THREE.FrontSide}`;

    if (!cacheMateriais.has(chave)) {
        cacheMateriais.set(chave, new THREE.MeshStandardMaterial({
            color: cor,
            roughness: 0.65,
            metalness: 0,
            flatShading: true,
            ...opcoes
        }));
    }

    return cacheMateriais.get(chave);
}

function criarMesh(geometria, cor, opcoes) {
    const mesh = new THREE.Mesh(geometria, obterMaterial(cor, opcoes));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
}

// Gerador pseudoaleatório determinístico (mesma semente => mesma fruta)
function criarAleatorio(semente) {
    let s = semente >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Ruído baseado na posição: vértices duplicados (costuras da esfera/lathe)
// recebem o mesmo deslocamento, então a malha não "rasga".
function ruido(x, y, z, semente) {
    const r = (v) => Math.round(v * 1e4) / 1e4;
    const s = Math.sin(r(x) * 12.9898 + r(y) * 78.233 + r(z) * 37.719 + semente * 4.1414) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Desloca os vértices radialmente para deixar a superfície irregular,
 * dando o aspecto "low poly" das referências.
 */
function irregularizar(geometria, intensidade = 0.06, semente = 1) {
    const pos = geometria.attributes.position;
    const v = new THREE.Vector3();

    for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if (v.lengthSq() < 1e-8) continue;

        v.multiplyScalar(1 + ruido(v.x, v.y, v.z, semente) * intensidade);
        pos.setXYZ(i, v.x, v.y, v.z);
    }

    pos.needsUpdate = true;
    return geometria;
}

/**
 * Pinta cada triângulo com uma única cor (cor por face).
 * `corDaFace(centro, indiceFace)` deve retornar um hex ou THREE.Color.
 * Uma pequena variação de brilho por face imita o sombreado das referências.
 */
function pintarFaces(geometria, corDaFace, variacao = 0.06, semente = 1) {
    const g = geometria.index ? geometria.toNonIndexed() : geometria;
    const pos = g.attributes.position;
    const cores = new Float32Array(pos.count * 3);

    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const centro = new THREE.Vector3();
    const cor = new THREE.Color();
    const aleatorio = criarAleatorio(semente);

    for (let i = 0; i < pos.count; i += 3) {
        a.fromBufferAttribute(pos, i);
        b.fromBufferAttribute(pos, i + 1);
        c.fromBufferAttribute(pos, i + 2);
        centro.copy(a).add(b).add(c).divideScalar(3);

        cor.set(corDaFace(centro, i / 3));
        cor.offsetHSL(0, 0, (aleatorio() * 2 - 1) * variacao);

        for (let k = 0; k < 3; k++) {
            cores[(i + k) * 3] = cor.r;
            cores[(i + k) * 3 + 1] = cor.g;
            cores[(i + k) * 3 + 2] = cor.b;
        }
    }

    g.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    g.computeVertexNormals();
    return g;
}

/**
 * Cria o corpo low poly de uma fruta: irregulariza, pinta as faces e
 * retorna o mesh. `cor` pode ser um hex ou uma função (centro) => cor.
 */
function criarCorpo(geometria, cor, { irregular = 0.06, variacao = 0.06, semente = 1 } = {}) {
    if (irregular > 0) irregularizar(geometria, irregular, semente);

    const corDaFace = typeof cor === 'function' ? cor : () => cor;
    const g = pintarFaces(geometria, corDaFace, variacao, semente);

    return criarMesh(g, 0xffffff, { vertexColors: true });
}

// Folha em losango com nervura central dobrada (cresce ao longo do eixo +X)
function geometriaFolha(comprimento = 0.4, largura = 0.18, dobra = 0.035) {
    const B = [0, 0, 0];
    const T = [comprimento, 0, 0];
    const M = [comprimento * 0.45, dobra, 0];
    const L1 = [comprimento * 0.3, 0, largura * 0.5];
    const L2 = [comprimento * 0.7, 0, largura * 0.35];
    const R1 = [comprimento * 0.3, 0, -largura * 0.5];
    const R2 = [comprimento * 0.7, 0, -largura * 0.35];

    const triangulos = [
        B, M, L1, M, L2, L1, M, T, L2,
        B, R1, M, M, R1, R2, M, R2, T
    ];

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(triangulos.flat(), 3));
    g.computeVertexNormals();
    return g;
}

function criarFolha(comprimento, largura, cor) {
    return criarMesh(geometriaFolha(comprimento, largura), cor, { side: THREE.DoubleSide });
}

function criarCaule(altura, raio, cor = 0x8d5a2b) {
    return criarMesh(new THREE.CylinderGeometry(raio * 0.7, raio, altura, 5), cor);
}

// Perfil (raio, altura) -> sólido de revolução low poly
function geometriaLathe(perfil, segmentos = 10) {
    const pontos = perfil.map(([x, y]) => new THREE.Vector2(x, y));
    return new THREE.LatheGeometry(pontos, segmentos);
}

function sementeAleatoria() {
    return Math.floor(Math.random() * 1e6);
}

// Dados úteis para física, colisão e corte
function finalizar(fruta, tipo, raio, corPolpa) {
    fruta.name = tipo;
    fruta.userData = { tipo, raio, corPolpa };
    return fruta;
}

/* ------------------------------------------------------------------ */
/* Frutas                                                              */
/* ------------------------------------------------------------------ */

// Maçã
export function criarMaca(semente = sementeAleatoria()) {
    const fruta = new THREE.Group();

    // Perfil com "covinha" no topo, como na referência
    const corpo = criarCorpo(
        geometriaLathe([
            [0, -0.48], [0.25, -0.53], [0.5, -0.38], [0.64, -0.1],
            [0.65, 0.15], [0.55, 0.4], [0.32, 0.52], [0.12, 0.44], [0, 0.36]
        ], 12),
        0xe53935,
        { irregular: 0.04, semente }
    );

    const caule = criarCaule(0.32, 0.045);
    caule.position.set(0.03, 0.5, 0);
    caule.rotation.z = -0.25;

    const folha = criarFolha(0.38, 0.2, 0x66bb6a);
    folha.position.set(0.06, 0.58, 0);
    folha.rotation.set(0.3, 0, 0.45);

    fruta.add(corpo, caule, folha);
    return finalizar(fruta, 'maca', 0.65, 0xfff3c4);
}

// Laranja
export function criarLaranja(semente = sementeAleatoria()) {
    const fruta = new THREE.Group();

    const corpo = criarCorpo(
        new THREE.IcosahedronGeometry(0.6, 1),
        0xf28c28,
        { irregular: 0.06, variacao: 0.08, semente }
    );

    // Cálice em estrela no topo
    const calice = criarMesh(new THREE.ConeGeometry(0.1, 0.05, 5), 0x43a047);
    calice.position.y = 0.6;

    const caule = criarCaule(0.2, 0.025, 0x2e7d32);
    caule.position.y = 0.68;

    const folha1 = criarFolha(0.32, 0.17, 0x2e9e46);
    folha1.position.set(0, 0.74, 0);
    folha1.rotation.set(0, 0.2, 0.35);

    const folha2 = criarFolha(0.28, 0.15, 0x37b24d);
    folha2.position.set(0, 0.72, 0);
    folha2.rotation.set(0, Math.PI + 0.3, 0.3);

    fruta.add(corpo, calice, caule, folha1, folha2);
    return finalizar(fruta, 'laranja', 0.6, 0xffa726);
}

// Melancia
export function criarMelancia(semente = sementeAleatoria()) {
    const fruta = new THREE.Group();

    const verdeClaro = new THREE.Color(0x3fae4a);
    const verdeEscuro = new THREE.Color(0x1d6b2b);

    // Listras que correm de ponta a ponta (eixo X), levemente onduladas
    const corpo = criarCorpo(
        new THREE.SphereGeometry(0.75, 20, 14),
        (c) => {
            const angulo = Math.atan2(c.z, c.y) + Math.sin(c.x * 4) * 0.08;
            return Math.sin(angulo * 5) > 0 ? verdeClaro : verdeEscuro;
        },
        { irregular: 0.04, variacao: 0.03, semente }
    );
    corpo.scale.set(1.2, 0.95, 0.95);

    const caule = criarCaule(0.14, 0.04);
    caule.position.x = 0.92;
    caule.rotation.z = Math.PI / 2;

    fruta.add(corpo, caule);
    return finalizar(fruta, 'melancia', 0.9, 0xe53935);
}

// Banana
export function criarBanana(semente = sementeAleatoria()) {
    const fruta = new THREE.Group();

    const curva = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.9, 0.28, 0),
        new THREE.Vector3(0, -0.48, 0),
        new THREE.Vector3(0.9, 0.28, 0)
    );

    // Tubo pentagonal (5 lados = "quinas" da banana)
    const segmentos = 12;
    const lados = 5;
    const raio = 0.2;
    const geometria = new THREE.TubeGeometry(curva, segmentos, raio, lados, false);

    // Afina as pontas: fecha na ponta esquerda e deixa espaço para o cabinho
    const pos = geometria.attributes.position;
    const v = new THREE.Vector3();
    const p = new THREE.Vector3();

    for (let i = 0; i <= segmentos; i++) {
        const t = i / segmentos;
        curva.getPointAt(t, p);
        const afinamento = Math.pow(Math.max(Math.sin(Math.PI * t), t > 0.5 ? 0.35 : 0), 0.6);

        for (let j = 0; j <= lados; j++) {
            const indice = i * (lados + 1) + j;
            v.fromBufferAttribute(pos, indice).sub(p).multiplyScalar(afinamento).add(p);
            pos.setXYZ(indice, v.x, v.y, v.z);
        }
    }

    const corpo = criarCorpo(geometria, 0xf2d54a, { irregular: 0, variacao: 0.05, semente });

    // Cabinho na extremidade direita, alinhado com a tangente da curva
    const tangente = curva.getTangentAt(1);
    const cabo = criarCaule(0.2, 0.07, 0x8d6e3f);
    cabo.position.copy(curva.getPointAt(1)).addScaledVector(tangente, 0.08);
    cabo.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangente);

    // Ponta escura do outro lado
    const ponta = criarMesh(new THREE.IcosahedronGeometry(0.035, 0), 0x4e342e);
    ponta.position.copy(curva.getPointAt(0));

    fruta.add(corpo, cabo, ponta);
    return finalizar(fruta, 'banana', 0.95, 0xfff1b5);
}

/* ------------------------------------------------------------------ */
/* Catálogo para o jogo                                                */
/* ------------------------------------------------------------------ */

export const FRUTAS = {
    maca: criarMaca,
    laranja: criarLaranja,
    melancia: criarMelancia,
    banana: criarBanana
};

export const TIPOS_FRUTAS = Object.keys(FRUTAS);

export function criarFruta(tipo) {
    const fabrica = FRUTAS[tipo];
    if (!fabrica) throw new Error(`Fruta desconhecida: ${tipo}`);
    return fabrica();
}

export function criarFrutaAleatoria() {
    const tipo = TIPOS_FRUTAS[Math.floor(Math.random() * TIPOS_FRUTAS.length)];
    return criarFruta(tipo);
}
