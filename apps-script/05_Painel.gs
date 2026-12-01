/**
 * JURIS ELITE · Aba Painel_Mentoria (primeira aba da planilha do aluno).
 * Reescrita a cada check-in, às 4h40 (análise do Gemini) e às 5h (plano do dia).
 */

function escreverPainel_(ss, s, sugestoes, retornoGemini) {
  prepararPlanilhaAluno_(ss);
  const sh = ss.getSheetByName(JE.ABAS_ALUNO.PAINEL);
  const C = JE.COR;
  sh.clear();
  sh.clearConditionalFormatRules();
  sh.setHiddenGridlines(true);
  const larg = [16, 120, 210, 90, 90, 110, 110, 110, 300, 150];
  larg.forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  const NC = 9; // colunas B..J
  let r = 2;

  function faixa(texto, fundo, cor, tam, peso) {
    const rg = sh.getRange(r, 2, 1, NC).merge();
    rg.setValue(texto).setBackground(fundo).setFontColor(cor).setFontSize(tam || 11)
      .setFontWeight(peso || 'bold').setVerticalAlignment('middle').setWrap(true);
    return rg;
  }
  function rotulo(texto) {
    r += 1;
    faixa(texto, '#FFFFFF', C.OURO_TEXTO, 10).setFontFamily('Inter');
    sh.getRange(r, 2, 1, NC).setBorder(null, null, true, null, null, null, C.OURO, SpreadsheetApp.BorderStyle.SOLID_THICK);
    r += 1;
  }
  function tabela(cab, linhas, largCols) {
    const n = cab.length;
    sh.getRange(r, 2, 1, n).setValues([cab]);
    estiloCabecalho_(sh.getRange(r, 2, 1, n));
    r += 1;
    if (linhas.length) {
      sh.getRange(r, 2, linhas.length, n).setValues(linhas).setFontFamily('Inter').setFontSize(10)
        .setVerticalAlignment('top').setWrap(true).setFontColor(C.GRAFITE);
      for (let i = 0; i < linhas.length; i++) {
        sh.getRange(r + i, 2, 1, n).setBackground(i % 2 ? C.CREME_FUNDO : '#FFFFFF');
      }
      sh.getRange(r, 2, linhas.length, n).setBorder(true, true, true, true, false, true, C.BORDA, SpreadsheetApp.BorderStyle.SOLID);
      r += linhas.length;
    }
  }

  // Cabeçalho
  faixa('JURIS ELITE  ·  PAINEL DA MENTORIA', C.MARINHO, C.CREME, 16).setFontFamily('Playfair Display');
  sh.setRowHeight(r, 44);
  r += 1;
  faixa((s.nome || '').toUpperCase() + (s.linha ? '  ·  ' + s.linha.toUpperCase() : '') + '  ·  Prof. Walter Ruiz e Prof. Diego Souza',
    C.MARINHO, C.OURO_CLARO, 10).setFontFamily('Inter');
  r += 1;
  faixa('Atualizado em ' + agora_() + '. Esta aba é gerada automaticamente a partir do seu check-in diário. Não edite aqui: use o formulário.',
    C.CREME, C.GRAFITE_SUAVE, 9, 'normal').setFontFamily('Inter');
  r += 2;

  // KPIs
  const w = s.semana;
  const kpis = [
    ['DIAS ATÉ A PROVA', s.diasProva === null ? 'a definir' : (s.diasProva < 0 ? 'prova realizada' : String(s.diasProva))],
    ['FASE', s.fase],
    ['SEQUÊNCIA', s.sequencia + (s.sequencia === 1 ? ' dia' : ' dias')],
    ['HORAS EM 7 DIAS', horasTxt_(w.horas) + (w.meta ? ' de ' + horasTxt_(w.meta) : '')],
    ['QUESTÕES EM 7 DIAS', String(w.questoes)],
    ['ACERTO EM 7 DIAS', w.questoes ? pctTxt_(w.acertos, w.questoes) : 'sem questões'],
    ['COBERTURA DO EDITAL', s.checklist.total ? pctTxt_(s.checklist.concluidos, s.checklist.total) + ' (' + s.checklist.concluidos + '/' + s.checklist.total + ')' : '-'],
    ['ACERTO ACUMULADO', s.checklist.questoes ? pctTxt_(s.checklist.acertos, s.checklist.questoes) + ' em ' + s.checklist.questoes : '-'],
    ['REVISÕES PENDENTES', s.revisoes.pendentes + (s.revisoes.atrasadas ? ' (' + s.revisoes.atrasadas + ' atrasadas)' : '')]
  ];
  sh.getRange(r, 2, 1, kpis.length).setValues([kpis.map(function (k) { return k[0]; })])
    .setFontFamily('Inter').setFontSize(8).setFontWeight('bold').setFontColor(C.OURO_TEXTO).setWrap(true);
  r += 1;
  sh.getRange(r, 2, 1, kpis.length).setValues([kpis.map(function (k) { return k[1]; })])
    .setFontFamily('Playfair Display').setFontSize(14).setFontWeight('bold').setFontColor(C.MARINHO)
    .setBackground(C.CREME).setWrap(true).setVerticalAlignment('middle');
  sh.setRowHeight(r, 46);
  sh.getRange(r - 1, 2, 2, kpis.length).setBorder(true, true, true, true, true, null, C.BORDA, SpreadsheetApp.BorderStyle.SOLID);
  r += 1;

  // Tarefa de hoje
  const cr = s.cronogramaHoje;
  rotulo('TAREFA DE HOJE  ·  ' + s.diaSemana.toUpperCase() + ', ' + isoBR_(s.data));
  tabela(['Disciplina 1', 'Disciplina 2', 'Meta de questões', 'Horas previstas', 'Foco do dia'],
    [[cr.disciplinas[0] || '-', cr.disciplinas[1] || '-', cr.metaQuestoes || '-', cr.horasTexto || '-', cr.foco || '-']]);

  // O que fazer agora
  rotulo('O QUE FAZER AGORA  ·  SUGESTÕES DO MÉTODO WALTER & DIEGO');
  tabela(['Urgência', 'Ponto', 'Orientação'],
    sugestoes.length ? sugestoes.map(function (g) {
      return [g.prioridade === 1 ? 'ALTA' : g.prioridade === 2 ? 'MÉDIA' : 'BAIXA', g.titulo, g.texto];
    }) : [['-', 'Sem pendências', 'Siga o cronograma do dia e registre o check-in à noite.']]);
  // a orientação ocupa as colunas D..J
  const iniSug = r - Math.max(1, sugestoes.length);
  for (let i = iniSug - 1; i < r; i++) sh.getRange(i, 4, 1, NC - 2).merge();
  for (let i = 0; i < sugestoes.length; i++) {
    const cel = sh.getRange(iniSug + i, 2);
    if (sugestoes[i].prioridade === 1) cel.setFontColor(C.ALERTA).setFontWeight('bold');
    else if (sugestoes[i].prioridade === 2) cel.setFontColor('#8A5A12').setFontWeight('bold');
    else cel.setFontColor(C.ACERTO).setFontWeight('bold');
  }

  // Disciplinas
  rotulo('ESCADA DE PRIORIDADES ATUALIZADA PELO SEU DESEMPENHO');
  tabela(['Prioridade', 'Disciplina', 'Peso', 'Pontos na prova', 'Acerto estimado', 'Pontos em aberto', 'Cobertura', 'Próximo tópico', 'Base do cálculo'],
    s.disciplinas.map(function (d) {
      return [d.prioridade, d.nome, d.peso, d.pontos, Math.round(d.acerto * 100) / 100, Math.round(d.emAberto * 10) / 10,
        d.topicos ? d.concluidos + '/' + d.topicos : '-', d.proximoTopico || '-', d.fonte + (d.questoesFeitas ? ' (' + d.questoesFeitas + ' q.)' : '')];
    }));
  if (s.disciplinas.length) {
    const ini = r - s.disciplinas.length;
    sh.getRange(ini, 6, s.disciplinas.length, 1).setNumberFormat('0%');
    s.disciplinas.forEach(function (d, i) {
      const cor = d.prioridade === 'P1' ? C.ALERTA : d.prioridade === 'P2' ? '#8A5A12' : d.prioridade === 'P3' ? C.MARINHO : C.ACERTO;
      sh.getRange(ini + i, 2).setFontColor(cor).setFontWeight('bold');
    });
  }

  // Revisões
  rotulo('REVISÕES PROGRAMADAS ATÉ HOJE (D+1, D+7, D+30)');
  tabela(['Data', 'Etapa', 'Disciplina', 'Tópico'],
    s.revisoes.lista.length ? s.revisoes.lista.map(function (v) {
      return [isoBR_(v.data) + (v.atrasada ? ' (atrasada)' : ''), v.etapa, v.disciplina, v.topico];
    }) : [['-', '-', '-', 'Nenhuma revisão pendente.']]);
  const iniRev = r - Math.max(1, s.revisoes.lista.length);
  for (let i = iniRev - 1; i < r; i++) sh.getRange(i, 5, 1, NC - 3).merge();

  // Gemini
  if (retornoGemini) {
    rotulo('ANÁLISE DO CRUZAMENTO DAS 4H (GEMINI)');
    faixa(retornoGemini, C.CREME_FUNDO, C.GRAFITE, 10, 'normal').setFontFamily('Inter');
    sh.setRowHeight(r, Math.min(400, 22 + 16 * Math.ceil(String(retornoGemini).length / 120)));
    r += 1;
  }

  // Rodapé
  r += 1;
  faixa('Juris Elite · Mentoria · Prof. Walter Ruiz e Prof. Diego Souza. Preparatório particular e independente. ' +
    'As sugestões orientam o estudo e não garantem resultado. Dúvidas: WhatsApp (94) 99127-7972.',
    C.MARINHO, C.CREME, 8, 'normal').setFontFamily('Inter');
  sh.setFrozenRows(0);
  ss.setActiveSheet(sh);
  ss.moveActiveSheet(1);
}
