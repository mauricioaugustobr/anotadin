// ---------------------------------------------------------------------------
// Conteúdo inicial (primeira execução)
// ---------------------------------------------------------------------------

import { emptyText } from './richText';
import { makeBlock, makeCodeBlock } from './blocks';
import type { Block, Page, PersistedData, RichSegment, RichText } from '@/types';

function seg(text: string, extra: Partial<RichSegment> = {}): RichSegment {
  return { text, ...extra };
}

function rt(...segments: RichSegment[]): RichText {
  return segments;
}

function buildPage(
  id: string,
  title: string,
  icon: string | null,
  parentId: string | null,
  blocks: Block[]
): Page {
  const now = Date.now();
  return {
    id,
    title,
    icon,
    parentId,
    children: [],
    blockOrder: blocks.map((b) => b.id),
    createdAt: now,
    updatedAt: now,
  };
}

export function seedData(): PersistedData {
  const blocks: Record<string, Block> = {};
  const pages: Record<string, Page> = {};
  const rootPageIds: string[] = [];

  const welcomeId = 'p_welcome';
  const ideasId = 'p_ideas';
  const subId = 'p_sub';

  // -------------------------------------------------------------------------
  // Página de boas-vindas
  // -------------------------------------------------------------------------
  const guideId = 'p_guide';
  const firstTodo = makeBlock('to_do', guideId, rt(seg('Explorar os blocos desta página')));
  firstTodo.checked = true;

  const guideBlocks: Block[] = [
    makeBlock(
      'paragraph',
      guideId,
      rt(
        seg('O '),
        seg('ANOTADIN', { bold: true }),
        seg(' é um aplicativo de notas '),
        seg('open source', { italic: true }),
        seg(
          ' inspirado no Notion. Esta página mostra tudo o que você pode fazer — fique à vontade para editar, apagar e explorar. 🙂'
        )
      )
    ),
    makeBlock('heading_1', guideId, rt(seg('✨ Blocos para tudo'))),
    makeBlock(
      'paragraph',
      guideId,
      rt(
        seg('Escreva '),
        seg('negrito', { bold: true }),
        seg(', '),
        seg('itálico', { italic: true }),
        seg(', '),
        seg('riscado', { strikethrough: true }),
        seg(' e '),
        seg('código', { code: true }),
        seg(' inline. Selecione um texto para ver a barra de formatação, ou use '),
        seg('Ctrl+B', { code: true }),
        seg(', '),
        seg('Ctrl+I', { code: true }),
        seg(', '),
        seg('Ctrl+E', { code: true }),
        seg(' e '),
        seg('Ctrl+K', { code: true }),
        seg(' para criar '),
        seg('links', { link: 'https://github.com', underline: true }),
        seg('.')
      )
    ),
    makeBlock('heading_2', guideId, rt(seg('💡 Dicas rápidas'))),
    makeBlock(
      'bulleted_list',
      guideId,
      rt(seg('Digite '), seg('/', { code: true }), seg(' para abrir o menu de comandos'))
    ),
    makeBlock(
      'bulleted_list',
      guideId,
      rt(
        seg('Use '),
        seg('#', { code: true }),
        seg(', '),
        seg('-', { code: true }),
        seg(' e '),
        seg('[]', { code: true }),
        seg(' no início da linha para atalhos Markdown')
      )
    ),
    makeBlock(
      'bulleted_list',
      guideId,
      rt(
        seg('Arraste o '),
        seg('⠿', { code: true }),
        seg(' para mover blocos ou use o menu do bloco no celular')
      )
    ),
    makeBlock(
      'bulleted_list',
      guideId,
      rt(
        seg('Pressione '),
        seg('Tab', { code: true }),
        seg(' e '),
        seg('Shift+Tab', { code: true }),
        seg(' para indentar')
      )
    ),
    makeBlock(
      'bulleted_list',
      guideId,
      rt(seg('Pressione '), seg('Ctrl+P', { code: true }), seg(' para pesquisar páginas'))
    ),
    makeBlock('heading_2', guideId, rt(seg('📋 Listas e tarefas'))),
    firstTodo,
    makeBlock('to_do', guideId, rt(seg('Criar minha primeira página'))),
    makeBlock('to_do', guideId, rt(seg('Clicar no checkbox para marcar ✓'))),
    makeBlock('heading_2', guideId, rt(seg('💬 Citações e chamadas'))),
    makeBlock(
      'quote',
      guideId,
      rt(seg('A simplicidade é a sofisticação máxima.', { italic: true }), seg(' — Leonardo da Vinci'))
    ),
    makeBlock(
      'callout',
      guideId,
      rt(
        seg('Dica: pressione '),
        seg('Ctrl+Shift+L', { code: true }),
        seg(' para alternar entre o tema claro e o escuro.')
      )
    ),
    makeBlock('heading_2', guideId, rt(seg('🧑‍💻 Código'))),
    makeCodeBlock(
      guideId,
      "const anotadin = {\n  nome: 'ANOTADIN',\n  licenca: 'MIT',\n  inspiradoEm: 'Notion'\n};\n\nconsole.log('Olá, mundo!');",
      'javascript'
    ),
    makeBlock('divider', guideId, emptyText()),
    makeBlock(
      'paragraph',
      guideId,
      rt(
        seg('Cada página pode ter '),
        seg('subpáginas', { bold: true }),
        seg(' — na barra lateral, use o botão '),
        seg('+', { code: true }),
        seg('. Esta página de boas-vindas tem uma subpágina de exemplo.')
      )
    ),
  ];

  // -------------------------------------------------------------------------
  for (const block of guideBlocks) {
    if (block.type === 'to_do') block.tutorialExample = block.content.map((segment) => segment.text).join('');
  }
  const welcomeBlocks: Block[] = [
    makeBlock('heading_2', welcomeId, rt(seg('Experimente aqui'))),
    makeBlock(
      'paragraph',
      welcomeId,
      rt(
        seg('Escreva nesta página ou digite '),
        seg('/', { code: true }),
        seg(' para inserir uma lista, imagem ou tabela.')
      )
    ),
    makeBlock(
      'callout',
      welcomeId,
      rt(
        seg(
          'Suas páginas ficam neste navegador. Faça uma cópia antes de limpar os dados ou trocar de dispositivo.'
        )
      )
    ),
    makeBlock('heading_2', welcomeId, rt(seg('Um exemplo de código'))),
    makeCodeBlock(
      welcomeId,
      "const anotadin = {\n  nome: 'ANOTADIN',\n  licenca: 'MIT',\n  inspiradoEm: 'Notion'\n};\n\nconsole.log('Olá, mundo!');",
      'javascript'
    ),
  ];

  const toggle = makeBlock('toggle', ideasId, rt(seg('Projetos futuros')));
  const childA = makeBlock('bulleted_list', ideasId, rt(seg('Modo colaborativo em tempo real')));
  const childB = makeBlock('bulleted_list', ideasId, rt(seg('Desenhar novos ícones')));
  toggle.children = [childA.id, childB.id];

  const ideasBlocks: Block[] = [
    makeBlock('heading_1', ideasId, rt(seg('Minhas ideias 💭'))),
    makeBlock('paragraph', ideasId, rt(seg('Um lugar para capturar pensamentos antes que eles escapem.'))),
    makeBlock('bulleted_list', ideasId, rt(seg('Estudar o código-fonte do ANOTADIN'))),
    makeBlock('bulleted_list', ideasId, rt(seg('Contribuir com o projeto no GitHub'))),
    toggle,
  ];

  // -------------------------------------------------------------------------
  // Subpágina de exemplo
  // -------------------------------------------------------------------------
  const subBlocks: Block[] = [
    makeBlock(
      'paragraph',
      subId,
      rt(
        seg('Esta é uma '),
        seg('subpágina', { bold: true }),
        seg(
          '. Na barra lateral, você pode arrastar páginas para reorganizá-las ou aninhá-las dentro de outras.'
        )
      )
    ),
    makeBlock('bulleted_list', subId, rt(seg('Abra o menu da página para ver as opções.'))),
  ];

  // -------------------------------------------------------------------------
  // Montagem
  // -------------------------------------------------------------------------
  const welcome = buildPage(welcomeId, 'Bem-vindo ao ANOTADIN', '📝', null, welcomeBlocks);
  const ideas = buildPage(ideasId, 'Minhas ideias', '💭', null, ideasBlocks);
  const sub = buildPage(subId, 'Subpágina de exemplo', '📄', welcomeId, subBlocks);

  welcome.children = [subId, guideId];
  pages[guideId] = buildPage(guideId, 'Exemplos de blocos', '📚', welcomeId, guideBlocks);
  ideas.updatedAt = Date.now() - 3600_000;

  pages[welcomeId] = welcome;
  pages[ideasId] = ideas;
  pages[subId] = sub;
  for (const b of [...guideBlocks, ...welcomeBlocks, ...ideasBlocks, childA, childB, ...subBlocks]) {
    blocks[b.id] = b;
  }

  rootPageIds.push(welcomeId, ideasId);

  return { pages, blocks, rootPageIds, currentPageId: welcomeId };
}
