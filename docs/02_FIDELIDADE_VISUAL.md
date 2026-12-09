# 02 — Fidelidade visual

Use [Andando_com_a_Biblia_Prototipo.html](../referencias/visual/Andando_com_a_Biblia_Prototipo.html) como referência de tela e compare a implementação com ele nas mesmas dimensões. O protótipo inclui o app do membro e o painel administrativo. O [Guia de Telas](../referencias/visual/Guia_de_Telas_Original.md) descreve as telas e estados.

## O que preservar

| Elemento | Direção para implementação |
| --- | --- |
| Marca | A assinatura do projeto deve manter as proporções. Use a versão escura em superfícies claras e a versão clara sobre fundos escuros, conforme o protótipo. |
| Paleta | Azul profundo `#112532`, laranja `#E0680E`, cinza azulado `#525C65`, papel `#EFEBE7`, creme `#FFFDFB` e pêssego `#F6DBC4`. |
| Tipografia | Funnel Display. Preserve o peso e a escala de títulos, texto de leitura, legendas e ações. |
| Início | Logo e conta no topo, saudação, foto de Bíblia com CTA de leitura, progresso, atalhos e área do versículo/EBD na hierarquia do protótipo. |
| Bíblia | Reproduzir a capa com imagem, o painel claro de retomada, a leitura em coluna com navegação e os controles do leitor na linguagem do protótipo. |
| EBD | Manter os cartões do encontro, a ação de presença, a confirmação e o histórico. O QR administrativo precisa de contraste e área de silêncio ao redor para funcionar no telão. |
| Administração | Usar a composição, controles, espaçamento, menus e cartões administrativos do HTML. Os estados reais ocupam o lugar dos dados de demonstração. |
| Navegação | Barra inferior fixa no mobile. Navegação lateral no desktop. As cinco entradas são Início, Bíblia, Planos, EBD e Perfil. |

## Assets prontos

- `referencias/visual/Marca_Cabecalho.png`, `Marca_Sobre_Fundo_Escuro.png`, `Simbolo.webp`, `Foto_Biblia_Hero.jpg` e `Funnel_Display.woff2` são os recursos do próprio protótipo, extraídos sem mudança visual.
- `referencias/visual/Manual_Identidade_Visual.pdf` contém as aplicações oficiais de marca. As pastas `logos-originais/` e `mockups/` complementam a referência.
- Na implementação, coloque os recursos aplicáveis em uma pasta própria de assets públicos e defina cores, tipografia e superfícies compartilhadas. Preserve as referências dentro do kit.

## Revisão visual

Compare cada tela entregue com o protótipo em **390 × 844** e **1440 × 900**, com dados de quantidade semelhante nos dois lados. Priorize ordem do conteúdo, posição do CTA, alinhamento, escala, imagem e navegação. Valide também uma largura estreita para evitar rolagem horizontal. Confira contraste, navegação por teclado, foco visível, zoom e leitura com fonte ampliada. No leitor, ofereça uma ação acessível de seleção e cópia além do gesto de toque prolongado. Quando a comparação no navegador estiver disponível, registre o que foi comparado e ajuste desvios visíveis.
