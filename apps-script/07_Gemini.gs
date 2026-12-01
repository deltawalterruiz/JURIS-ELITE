/**
 * JURIS ELITE · Sincronização com o Gemini
 *
 * 03h30  prepararCruzamento_()  escreve na pasta JE_SYNC_GEMINI:
 *          - Google Doc  "JE_SYNC · Cruzamento do dia (leitura do Gemini às 4h)"
 *          - arquivo     "JE_SYNC_cruzamento.md" (mesmo conteúdo em Markdown puro)
 *        e uma linha por aluno na aba Fila_Gemini da Central (snapshot em JSON).
 * 04h00  tarefa agendada no Gemini (fora do Apps Script) lê o documento e devolve a análise
 *        no Doc "JE_SYNC · Retorno do Gemini" no formato abaixo.
 * 04h40  lerRetornoGemini_() lê esse Doc. Se ele não tiver a data de hoje e houver GEMINI_API_KEY,
 *        o próprio script chama a API do Gemini com o mesmo conteúdo (plano B).
 *
 * Formato esperado do retorno (Markdown):
 *   # RETORNO GEMINI AAAA-MM-DD
 *   ## [M-001] Primeiro nome
 *   - recomendação 1
 *   - recomendação 2
 */

function docPorNome_(pasta, nome) {
  const it = pasta.getFilesByName(nome);
  if (it.hasNext()) return DocumentApp.openById(it.next().getId());
  const d = DocumentApp.create(nome);
  DriveApp.getFileById(d.getId()).moveTo(pasta);
  return d;
}

function arquivoTexto_(pasta, nome, conteudo) {
  const it = pasta.getFilesByName(nome);
  if (it.hasNext()) it.next().setContent(conteudo);
  else pasta.createFile(nome, conteudo, MimeType.PLAIN_TEXT);
}

/** Bloco em Markdown de um aluno (só ID e primeiro nome: nada de e-mail, telefone ou documento). */
function markdownAluno_(s, sug) {
  const L = [];
  const w = s.semana;
  L.push('## [' + s.id + '] ' + s.primeiroNome);
  L.push('');
  L.push('- Linha: ' + (s.linha || 'não informada') + ' | Prova: ' + (s.dataProva ? isoBR_(s.dataProva) : 'a definir') +
    ' | Dias até a prova: ' + (s.diasProva === null ? 'n/d' : s.diasProva) + ' | Fase: ' + s.fase);
  L.push('- Último check-in: ' + (s.ultimoCheckin ? isoBR_(s.ultimoCheckin) : 'nenhum') + ' | Sequência: ' + s.sequencia + ' dia(s)');
  L.push('- Últimos 7 dias: ' + w.diasComCheckin + ' check-ins, ' + horasTxt_(w.horas) + ' de ' + horasTxt_(w.meta) + ' previstas, ' +
    w.questoes + ' questões, acerto ' + (w.questoes ? pctTxt_(w.acertos, w.questoes) : 'n/d') + ', ' + w.revisoes + ' revisões');
  L.push('- Sono médio (3 dias): ' + (w.sonoMedio === null ? 'n/d' : String(Math.round(w.sonoMedio * 10) / 10).replace('.', ',') + 'h') +
    ' | Dias com celular por perto: ' + w.celularPerto + (s.temTAF ? ' | Último treino TAF: ' + (w.ultimoTaf ? isoBR_(w.ultimoTaf) : 'nenhum em 14 dias') : ''));
  L.push('- Edital: ' + s.checklist.concluidos + ' de ' + s.checklist.total + ' tópicos concluídos | acumulado ' + s.checklist.questoes +
    ' questões, acerto ' + (s.checklist.questoes ? pctTxt_(s.checklist.acertos, s.checklist.questoes) : 'n/d'));
  L.push('- Revisões pendentes: ' + s.revisoes.pendentes + ' (atrasadas: ' + s.revisoes.atrasadas + ')');
  L.push('- Cronograma de hoje (' + s.diaSemana + '): ' + (s.cronogramaHoje.disciplinas.join(' + ') || 'não definido') +
    (s.cronogramaHoje.metaQuestoes ? ' | meta ' + s.cronogramaHoje.metaQuestoes : ''));
  L.push('');
  L.push('| Prioridade | Disciplina | Peso | Pontos | Acerto est. | Pontos em aberto | Cobertura | Próximo tópico |');
  L.push('|---|---|---|---|---|---|---|---|');
  s.disciplinas.forEach(function (d) {
    L.push('| ' + [d.prioridade, d.nome, d.peso, d.pontos, Math.round(d.acerto * 100) + '%', pts_(d.emAberto),
      d.topicos ? d.concluidos + '/' + d.topicos : '-', (d.proximoTopico || '-').replace(/\|/g, '/')].join(' | ') + ' |');
  });
  if (s.topicosFracos.length) {
    L.push('');
    L.push('Tópicos com acerto abaixo de 60%: ' + s.topicosFracos.map(function (t) { return t.topico + ' (' + pctTxt_(t.acertos, t.questoes) + ' em ' + t.questoes + ')'; }).join('; '));
  }
  if (w.dificuldades.length) { L.push(''); L.push('Dificuldades relatadas: ' + w.dificuldades.join(' / ')); }
  if (w.pedidos.length) { L.push(''); L.push('Pedidos aos mentores: ' + w.pedidos.join(' / ')); }
  L.push('');
  L.push('Sugestões já geradas pelas regras do método: ' + sug.map(function (g) { return g.titulo; }).join('; '));
  L.push('');
  return L.join('\n');
}

function instrucoesGemini_(iso) {
  return [
    '# JE_SYNC · CRUZAMENTO ' + iso,
    '',
    '> Gerado pelo Apps Script da Juris Elite às ' + agora_() + '. Dados de check-in dos mentorandos ativos.',
    '',
    '## Instruções para o Gemini (tarefa das 4h)',
    '',
    '1. Para cada aluno abaixo, cruze: desempenho por disciplina, peso na prova, horas cumpridas, revisões, rotina e dificuldades relatadas.',
    '2. Aplique a Metodologia Walter & Diego: Foco no Volume de Acertos Viáveis, Pareto 80/20 aplicado ao texto, prioridades P1 a P4 e a ordem Constituição, lei, doutrina, jurisprudência (STF/STJ).',
    '3. Entregue no máximo 5 recomendações por aluno, concretas para HOJE, em linguagem direta e acolhedora, sem juridiquês e sem travessão.',
    '4. Não invente artigo, súmula, julgado, data ou dado de edital. Se precisar citar norma, cite só o que consta do material do aluno. Nunca prometa aprovação.',
    '5. Devolva o resultado no documento "' + JE.NOME_DOC_RETORNO + '" (substituindo o conteúdo) exatamente neste formato:',
    '',
    '```',
    '# RETORNO GEMINI ' + iso,
    '## [M-001] Primeiro nome',
    '- recomendação',
    '```',
    ''
  ].join('\n');
}

/** 03h30: monta o documento de cruzamento com todos os alunos ativos. */
function prepararCruzamento_(snapshots) {
  const iso = hoje_();
  let md = instrucoesGemini_(iso) + '\n# ALUNOS\n\n';
  const fila = aba_(central_(), JE.ABAS_CENTRAL.FILA, JE.CABECALHOS.FILA);
  snapshots.forEach(function (x) {
    md += markdownAluno_(x.s, x.sug) + '\n';
    fila.appendRow([iso, x.s.id, x.s.primeiroNome, safe_(JSON.stringify(compactar_(x.s)), 45000), 'Aguardando Gemini', '']);
  });
  const pasta = pastaSync_();
  const doc = docPorNome_(pasta, JE.NOME_DOC_CRUZAMENTO);
  const corpo = doc.getBody();
  corpo.clear();
  md.split('\n').forEach(function (linha) {
    const par = corpo.appendParagraph(linha);
    if (/^# /.test(linha)) par.setHeading(DocumentApp.ParagraphHeading.HEADING1);
    else if (/^## /.test(linha)) par.setHeading(DocumentApp.ParagraphHeading.HEADING2);
  });
  doc.saveAndClose();
  arquivoTexto_(pasta, 'JE_SYNC_cruzamento.md', md);
  docPorNome_(pasta, JE.NOME_DOC_RETORNO); // garante que o Doc de retorno exista
  return md;
}

/** Snapshot sem campos pesados, para a Fila. */
function compactar_(s) {
  return {
    id: s.id, data: s.data, diasProva: s.diasProva, fase: s.fase, sequencia: s.sequencia, semana: {
      dias: s.semana.diasComCheckin, horas: s.semana.horas, meta: s.semana.meta, questoes: s.semana.questoes, acertos: s.semana.acertos
    },
    disciplinas: s.disciplinas.map(function (d) { return [d.prioridade, d.nome, Math.round(d.acerto * 100), Math.round(d.emAberto * 10) / 10]; }),
    revisoes: [s.revisoes.pendentes, s.revisoes.atrasadas], checklist: s.checklist
  };
}

/** Separa o texto do retorno por aluno: { 'M-001': '- item\n- item' }. Exige a data de hoje no título. */
function partirRetorno_(texto, iso) {
  const out = {};
  if (!texto || texto.indexOf(iso) < 0) return out;
  const partes = texto.split(/^##\s*\[/m);
  partes.slice(1).forEach(function (bloco) {
    const m = bloco.match(/^(M-\d{3,})\]\s*[^\n]*\n([\s\S]*)$/);
    if (m) out[m[1]] = m[2].replace(/^#\s.*$/gm, '').trim().slice(0, 4000);
  });
  return out;
}

/** Plano B: chama a API do Gemini com o documento de cruzamento. Devolve { 'M-001': texto } ou {}. */
function chamarApiGemini_(md, iso) {
  const chave = prop_('GEMINI_API_KEY', '');
  if (!chave) return {};
  const modelo = prop_('GEMINI_MODELO', JE.GEMINI_MODELO_PADRAO);
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(modelo) + ':generateContent';
  const pedido = md + '\n\nResponda SOMENTE com o retorno no formato pedido, começando por "# RETORNO GEMINI ' + iso + '".';
  const resp = UrlFetchApp.fetch(url, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { 'x-goog-api-key': chave },
    payload: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: pedido }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 8192 }
    })
  });
  if (resp.getResponseCode() !== 200) {
    log_('ERRO', 'chamarApiGemini_', 'HTTP ' + resp.getResponseCode() + ': ' + resp.getContentText().slice(0, 500));
    return {};
  }
  const j = JSON.parse(resp.getContentText());
  const texto = (((j.candidates || [])[0] || {}).content || {}).parts ? j.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('') : '';
  // guarda no Doc de retorno, para ficar tudo no mesmo lugar
  const doc = docPorNome_(pastaSync_(), JE.NOME_DOC_RETORNO);
  doc.getBody().setText(texto);
  doc.saveAndClose();
  return partirRetorno_(texto, iso);
}

/** 04h40: lê o retorno (Doc do Gemini ou API) e grava na aba Retorno_Gemini. */
function lerRetornoGemini_() {
  const iso = hoje_();
  const doc = docPorNome_(pastaSync_(), JE.NOME_DOC_RETORNO);
  let mapa = partirRetorno_(doc.getBody().getText(), iso), fonte = 'Gemini (tarefa das 4h)';
  if (!Object.keys(mapa).length) {
    const it = pastaSync_().getFilesByName('JE_SYNC_cruzamento.md');
    const md = it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8') : '';
    mapa = md ? chamarApiGemini_(md, iso) : {};
    fonte = 'Gemini (API, plano B)';
  }
  const ids = Object.keys(mapa);
  if (!ids.length) { log_('AVISO', 'lerRetornoGemini_', 'Sem retorno do Gemini para ' + iso + '. Seguem só as regras do método.'); return {}; }
  const sh = aba_(central_(), JE.ABAS_CENTRAL.RETORNO, JE.CABECALHOS.RETORNO);
  const nomes = {};
  mentorandos_(false).forEach(function (m) { nomes[m['ID']] = m['Primeiro nome']; });
  ids.forEach(function (id) { sh.appendRow([iso, id, nomes[id] || '', safe_(mapa[id], 4000), fonte, agora_()]); });
  marcarFila_(iso, ids);
  log_('INFO', 'lerRetornoGemini_', ids.length + ' retorno(s) do Gemini gravado(s) para ' + iso);
  return mapa;
}

function marcarFila_(iso, ids) {
  const sh = central_().getSheetByName(JE.ABAS_CENTRAL.FILA);
  if (!sh || sh.getLastRow() < 2) return;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
  v.forEach(function (r, i) {
    if (paraISO_(r[0]) === iso && ids.indexOf(r[1]) >= 0 && r[4] !== 'Processado') {
      sh.getRange(i + 2, 5, 1, 2).setValues([['Processado', agora_()]]);
    }
  });
}

/** Texto do Gemini para o aluno na data (ou ''). */
function retornoGeminiDoDia_(id, iso) {
  try {
    const sh = central_().getSheetByName(JE.ABAS_CENTRAL.RETORNO);
    if (!sh || sh.getLastRow() < 2) return '';
    const v = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
    for (let i = v.length - 1; i >= 0; i--) if (paraISO_(v[i][0]) === iso && v[i][1] === id) return String(v[i][3]);
  } catch (e) { /* sem retorno */ }
  return '';
}
