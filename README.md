# PDI e Computação Gráfica

Jogo de corte de frutas controlado pela webcam, desenvolvido em JavaScript. O projeto integra Processamento Digital de Imagens (PDI) com OpenCV.js, rastreamento de mão com TensorFlow.js e MediaPipe Hands, e uma cena 3D renderizada com Three.js. A aplicação está na pasta [`pdi-projeto`](./pdi-projeto).

## Como executar

### Pré-requisitos

- Node.js compatível com o Vite instalado: `20.19.x` ou superior na linha 20, ou `22.12.0` ou superior. O npm acompanha a instalação do Node.js.
- Navegador com suporte a WebGL e acesso à webcam.
- Webcam disponível e permissão de câmera concedida ao site.
- Acesso à internet para instalar as dependências e carregar os arquivos do modelo de IA.

### Desenvolvimento

No terminal, a partir da pasta `PDI-Computacao-Grafica`, execute:

```bash
cd pdi-projeto
npm ci
npm run dev
```

Abra o endereço exibido pelo Vite no terminal (normalmente `http://localhost:5173`) e permita o uso da câmera. Aguarde a inicialização da webcam, do modelo de IA e do OpenCV.

Use a aplicação em `localhost` durante o desenvolvimento. Para acesso por outro endereço, utilize HTTPS, pois a captura da webcam depende de um contexto seguro. Não abra o `index.html` diretamente pelo explorador de arquivos.

### Build de produção

Dentro de `pdi-projeto`, execute:

```bash
npm run build
npm run preview
```

O build é gerado em `pdi-projeto/dist`. O comando `preview` permite conferir esse build localmente no endereço indicado no terminal.

### Como usar

1. Posicione uma mão no campo de visão da webcam, com iluminação suficiente.
2. Mova a ponta do dedo indicador para conduzir a espada na cena.
3. Faça movimentos sobre as frutas. O corte exige movimento na região da mão, velocidade mínima do indicador e colisão da espada com a fruta.
4. Abra **Processamento Digital de Imagens**, no canto superior direito, para visualizar as etapas e ajustar os parâmetros.
5. Ative **Inspecionar cena 3D** para pausar a atualização do jogo e explorar a cena com os controles de câmera. Desative a opção para retomar o jogo e restaurar a câmera.

Se a inicialização falhar, confira a mensagem exibida na tela, a permissão da câmera, a disponibilidade da webcam, a conexão com a internet e o suporte a WebGL.

## Pipeline: captura → PDI → IA → cena 3D

O fluxo principal é coordenado em [`src/main.js`](./pdi-projeto/src/main.js). A cada ciclo de detecção, o quadro capturado passa pelo PDI e depois pela detecção da mão. **A IA recebe o quadro colorido capturado, e não a máscara binária produzida pelo PDI.** Os resultados são combinados para controlar o jogo.

```mermaid
flowchart TD
    A[Webcam: captura de vídeo] --> B[Quadro espelhado e redimensionado para 320 × 240]
    B --> C[PDI: escala de cinza e filtro gaussiano]
    C --> D[Diferença entre quadros e limiarização]
    D --> E[Abertura morfológica: máscara de movimento]
    B --> F[IA: MediaPipe Hands com TensorFlow.js]
    F --> G[Posição do indicador e região da mão — ROI]
    E --> H[Combinação: movimento na ROI e velocidade do indicador]
    G --> H
    G --> I[Projeção da posição 2D no plano da cena 3D]
    E --> J[Recorte da máscara na ROI: textura da espada]
    G --> J
    H --> K[Validação do gesto e verificação de colisão]
    I --> K
    K --> L[Three.js: espada, frutas, cortes e física]
    J --> L
```

1. **Captura:** `getUserMedia` solicita vídeo de 640 × 480, sem áudio. Um canvas redimensiona os quadros para 320 × 240 e aplica espelhamento horizontal.
2. **PDI:** OpenCV.js gera uma máscara binária de movimento e calcula a proporção de pixels ativos no quadro.
3. **IA e integração:** o modelo `MediaPipeHands`, na variante `lite` com runtime `tfjs` e backend WebGL, detecta até uma mão. O ponto de índice 8 representa a ponta do indicador. Os pontos da mão delimitam uma região de interesse (ROI), com margem de 15 pixels e limites ajustados à imagem. O sistema mede o movimento nessa região e a velocidade do indicador entre detecções.
4. **Cena 3D:** a posição normalizada do indicador é projetada por um raio no plano `z = 0`. A espada acompanha essa posição, recebe uma textura derivada da máscara na ROI e pode cortar frutas quando o gesto e a colisão são válidos. Three.js renderiza a cena, enquanto o jogo atualiza o movimento das frutas e dos pedaços.

## Técnicas de PDI utilizadas

As operações de captura estão em [`src/capture.js`](./pdi-projeto/src/capture.js), e o processamento com OpenCV está em [`src/vision/opencv.js`](./pdi-projeto/src/vision/opencv.js).

| Técnica | Implementação | Finalidade |
| --- | --- | --- |
| Redimensionamento | Desenho do vídeo em canvas de 320 × 240 | Reduzir a quantidade de pixels processados. |
| Espelhamento horizontal | Transformação do canvas com `translate` e `scale(-1, 1)` | Fazer o controle acompanhar a imagem espelhada da webcam. |
| Conversão para escala de cinza | `cv.cvtColor` com `COLOR_RGBA2GRAY` | Representar a intensidade em um único canal. |
| Suavização gaussiana | `cv.GaussianBlur` | Reduzir ruídos antes de comparar os quadros. |
| Diferença absoluta entre quadros | `cv.absdiff` | Destacar alterações entre o quadro atual e o anterior, ambos suavizados. |
| Limiarização binária | `cv.threshold` com `THRESH_BINARY` | Converter diferenças acima do limiar em pixels brancos de uma máscara. |
| Abertura morfológica | `cv.morphologyEx` com `MORPH_OPEN` e elemento estruturante elíptico | Remover pequenos componentes da máscara por erosão seguida de dilatação. |
| Análise de movimento global e na ROI | `cv.countNonZero` e recorte com `Mat.roi` | Calcular a fração de pixels ativos no quadro e na região da mão. |

O rastreamento de mão é a etapa de IA; a projeção de coordenadas, a textura da espada, a física e a renderização pertencem à integração com a cena 3D.

### Parâmetros ajustáveis

Os valores iniciais estão em [`src/ui.js`](./pdi-projeto/src/ui.js) e podem ser alterados no painel durante a execução.

| Parâmetro | Valor inicial | Opções ou intervalo |
| --- | --- | --- |
| Filtro gaussiano | 5 × 5 | 3 × 3, 5 × 5, 7 × 7 ou 9 × 9 |
| Limiarização | 25 | 0 a 255 |
| Kernel morfológico | 3 × 3 | 1 × 1, 3 × 3, 5 × 5 ou 7 × 7 |
| Movimento mínimo na ROI | 0,02 (2%) | 0 a 0,20 (20%) |
| Velocidade mínima do indicador | 0,5 | 0 a 3, em coordenadas normalizadas por segundo |

A medida de movimento é `pixels ativos / total de pixels`. O corte usa essa medida na **ROI da mão**; a medida global é exibida para acompanhamento. A velocidade é calculada pelo deslocamento do indicador nas coordenadas normalizadas da imagem dividido pelo tempo entre capturas.

## Capturas de tela

**Pendente:** as capturas reais da aplicação ainda precisam ser adicionadas ao repositório.

Para registrar as funcionalidades, execute o projeto e salve estas duas capturas:

1. **Jogo e cena 3D:** mostre as frutas e o rastro da espada enquanto movimenta a mão diante da câmera.
2. **Etapas do PDI:** abra **Processamento Digital de Imagens** e capture o painel com Original, Escala de cinza, Gaussiano, Diferença, Limiarização e Morfologia, incluindo os parâmetros. Movimente a mão para evidenciar a máscara de movimento.

As imagens devem ser incluídas nesta seção após serem salvas no repositório, acompanhadas de legendas que identifiquem o que está sendo demonstrado.
