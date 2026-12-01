/**
 * JURIS ELITE · E-mails (layout da casa: marinho, ouro, creme; sem travessão)
 * Envio só para quem é mentorando ativo, tem e-mail na Central e deu consentimento no formulário.
 * Cota do Gmail comum: 100 destinatários por dia no Apps Script (Workspace: 1.500).
 */

/** Markdown simples (itens e negrito) em HTML seguro. */
function mdParaHtml_(md) {
  const linhas = escHtml_(md).split('\n');
  let html = '', lista = false;
  linhas.forEach(function (l) {
    const item = l.match(/^\s*[-*]\s+(.*)$/);
    const t = (item ? item[1] : l).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    if (item) { if (!lista) { html += '<ul style="margin:6px 0 6px 18px;padding:0">'; lista = true; } html += '<li style="margin:4px 0">' + t + '</li>'; }
    else { if (lista) { html += '</ul>'; lista = false; } if (t.trim()) html += '<p style="margin:6px 0">' + t + '</p>'; }
  });
  if (lista) html += '</ul>';
  return html;
}

function moldeEmail_(titulo, subtitulo, miolo) {
  const C = JE.COR;
  return '<!DOCTYPE html><html lang="pt-BR"><body style="margin:0;background:' + C.CREME + ';font-family:Inter,Segoe UI,Arial,sans-serif;color:' + C.GRAFITE + '">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + C.CREME + '"><tr><td align="center" style="padding:20px 10px">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid ' + C.BORDA + '">' +
    '<tr><td style="background:' + C.MARINHO + ';padding:22px 28px;border-bottom:3px solid ' + C.OURO + '">' +
    '<div style="font-family:Georgia,\'Playfair Display\',serif;font-size:22px;font-weight:bold;letter-spacing:.08em;color:' + C.CREME + '">JURIS ELITE</div>' +
    '<div style="font-size:11px;letter-spacing:.14em;color:' + C.OURO_CLARO + ';margin-top:4px">MENTORIA · PROF. WALTER RUIZ E PROF. DIEGO SOUZA</div></td></tr>' +
    '<tr><td style="padding:26px 28px 8px">' +
    '<div style="font-family:Georgia,\'Playfair Display\',serif;font-size:22px;color:' + C.MARINHO + ';font-weight:bold">' + escHtml_(titulo) + '</div>' +
    (subtitulo ? '<div style="font-size:13px;color:' + C.GRAFITE_SUAVE + ';margin-top:6px">' + escHtml_(subtitulo) + '</div>' : '') +
    '</td></tr><tr><td style="padding:8px 28px 24px;font-size:14px;line-height:1.55">' + miolo + '</td></tr>' +
    '<tr><td style="background:' + C.MARINHO + ';padding:16px 28px;font-size:11px;line-height:1.5;color:' + C.CREME + '">' +
    'Juris Elite · Marabá, Pará. Preparatório particular e independente, sem vínculo com bancas ou órgãos públicos. ' +
    'As orientações apoiam o seu estudo e não garantem resultado. Dúvidas: WhatsApp (94) 99127-7972.</td></tr>' +
    '</table></td></tr></table></body></html>';
}

function rotuloHtml_(t) {
  return '<div style="font-size:11px;font-weight:bold;letter-spacing:.12em;color:' + JE.COR.OURO_TEXTO + ';margin:22px 0 8px;padding-bottom:6px;border-bottom:3px solid ' + JE.COR.OURO + '">' + escHtml_(t) + '</div>';
}

function botaoHtml_(texto, url, ambar) {
  const C = JE.COR;
  return '<a href="' + escHtml_(url) + '" style="display:inline-block;margin:6px 8px 6px 0;padding:12px 20px;border-radius:999px;font-weight:bold;font-size:14px;text-decoration:none;' +
    (ambar ? 'background:' + C.AMBAR + ';color:' + C.MARINHO + ';' : 'border:2px solid ' + C.MARINHO + ';color:' + C.MARINHO + ';') + '">' + escHtml_(texto) + '</a>';
}

/** 05h: e-mail diário do aluno. */
function emailDiarioAluno_(m, s, sug, gemini) {
  const C = JE.COR, w = s.semana, cr = s.cronogramaHoje;
  let h = '<p style="margin:0 0 10px">Bom dia, <strong>' + escHtml_(s.primeiroNome) + '</strong>. Seu painel foi atualizado com o check-in de ontem e o cruzamento das 4h.</p>';

  h += '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0;border:1px solid ' + C.BORDA + '"><tr>';
  [['DIAS PARA A PROVA', s.diasProva === null ? 'a definir' : String(Math.max(0, s.diasProva))],
    ['SEQUÊNCIA', s.sequencia + (s.sequencia === 1 ? ' dia' : ' dias')],
    ['HORAS EM 7 DIAS', horasTxt_(w.horas) + (w.meta ? ' / ' + horasTxt_(w.meta) : '')],
    ['ACERTO EM 7 DIAS', w.questoes ? pctTxt_(w.acertos, w.questoes) : '-']].forEach(function (k) {
    h += '<td style="background:' + C.CREME + ';padding:12px 8px;text-align:center;border-right:1px solid ' + C.BORDA + '">' +
      '<div style="font-size:10px;letter-spacing:.1em;color:' + C.OURO_TEXTO + ';font-weight:bold">' + k[0] + '</div>' +
      '<div style="font-family:Georgia,serif;font-size:20px;color:' + C.MARINHO + ';font-weight:bold;margin-top:4px">' + escHtml_(k[1]) + '</div></td>';
  });
  h += '</tr></table>';

  h += rotuloHtml_('TAREFA DE HOJE · ' + s.diaSemana.toUpperCase());
  if (cr.disciplinas.length) {
    h += '<ul style="margin:6px 0 6px 18px;padding:0">' + cr.disciplinas.map(function (d) { return '<li style="margin:4px 0"><strong>' + escHtml_(d) + '</strong></li>'; }).join('') + '</ul>';
    if (cr.metaQuestoes) h += '<p style="margin:6px 0">Meta de questões: ' + escHtml_(cr.metaQuestoes) + (cr.horasTexto ? ' · ' + escHtml_(cr.horasTexto) : '') + '</p>';
    if (cr.foco) h += '<p style="margin:6px 0;color:' + C.GRAFITE_SUAVE + '">Foco: ' + escHtml_(cr.foco) + '</p>';
  } else {
    h += '<p>Siga o ciclo combinado com a mentoria.</p>';
  }

  if (s.revisoes.lista.length) {
    h += rotuloHtml_('REVISÕES PARA HOJE (' + s.revisoes.pendentes + ')');
    h += '<ul style="margin:6px 0 6px 18px;padding:0">' + s.revisoes.lista.slice(0, 6).map(function (r) {
      return '<li style="margin:4px 0">' + escHtml_(r.etapa) + ' · ' + escHtml_(r.topico) + (r.atrasada ? ' <span style="color:' + C.ALERTA + '">(atrasada)</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }

  if (sug.length) {
    h += rotuloHtml_('O QUE FAZER AGORA');
    sug.slice(0, 5).forEach(function (g) {
      const cor = g.prioridade === 1 ? C.ALERTA : g.prioridade === 2 ? C.AMBAR : C.ACERTO;
      h += '<div style="border-left:4px solid ' + cor + ';background:' + C.CREME_FUNDO + ';padding:10px 14px;margin:8px 0">' +
        '<div style="font-weight:bold;color:' + C.MARINHO + '">' + escHtml_(g.titulo) + '</div><div style="margin-top:4px">' + escHtml_(g.texto) + '</div></div>';
    });
  }

  if (gemini) {
    h += rotuloHtml_('ANÁLISE DO CRUZAMENTO DAS 4H');
    h += '<div style="border:1px solid ' + C.OURO + ';padding:10px 14px">' + mdParaHtml_(gemini) + '</div>';
  }

  h += '<div style="margin-top:22px">' +
    (m['Link pessoal'] ? botaoHtml_('Fazer o check-in de hoje', m['Link pessoal'], true) : '') +
    (m['Planilha URL'] ? botaoHtml_('Abrir minha planilha', m['Planilha URL'], false) : '') + '</div>';

  const assunto = 'Juris Elite · Seu plano de hoje, ' + isoBR_(s.data).slice(0, 5) +
    (s.diasProva !== null && s.diasProva >= 0 ? ' (' + s.diasProva + ' dias para a prova)' : '');
  MailApp.sendEmail({
    to: String(m['E-mail']).trim(), subject: assunto, name: JE.REMETENTE,
    htmlBody: moldeEmail_('Seu plano de hoje', s.diaSemana + ', ' + isoBR_(s.data) + ' · Fase: ' + s.fase, h),
    body: 'Bom dia, ' + s.primeiroNome + '. Seu painel da mentoria foi atualizado. Check-in: ' + (m['Link pessoal'] || '') + ' Planilha: ' + (m['Planilha URL'] || '')
  });
}

/** 05h: resumo para a equipe (todos os mentorandos numa tabela). */
function emailResumoEquipe_(linhas) {
  if (!linhas.length) return;
  const C = JE.COR;
  let h = '<p>Situação dos mentorandos ativos após o cruzamento das 4h.</p>' +
    '<table role="presentation" width="100%" cellpadding="6" cellspacing="0" style="border-collapse:collapse;font-size:12px">' +
    '<tr style="background:' + C.MARINHO + ';color:' + C.CREME + '"><th align="left">Aluno</th><th>Último check-in</th><th>Seq.</th><th>Horas 7d</th><th>Acerto 7d</th><th>P1</th><th align="left">Alerta</th></tr>';
  linhas.forEach(function (x, i) {
    const s = x.s;
    const parado = !s.ultimoCheckin || diasEntre_(s.ultimoCheckin, s.data) >= 2;
    h += '<tr style="background:' + (i % 2 ? C.CREME_FUNDO : '#FFFFFF') + '">' +
      '<td><a href="' + escHtml_(x.m['Planilha URL']) + '">' + escHtml_(s.id + ' ' + s.nome) + '</a></td>' +
      '<td align="center"' + (parado ? ' style="color:' + C.ALERTA + ';font-weight:bold"' : '') + '>' + (s.ultimoCheckin ? isoBR_(s.ultimoCheckin) : 'nunca') + '</td>' +
      '<td align="center">' + s.sequencia + '</td>' +
      '<td align="center">' + horasTxt_(s.semana.horas) + (s.semana.meta ? '/' + horasTxt_(s.semana.meta) : '') + '</td>' +
      '<td align="center">' + (s.semana.questoes ? pctTxt_(s.semana.acertos, s.semana.questoes) : '-') + '</td>' +
      '<td align="center">' + escHtml_(s.disciplinas.filter(function (d) { return d.prioridade === 'P1'; }).map(function (d) { return d.nome; }).join(', ')) + '</td>' +
      '<td>' + escHtml_((x.sug[0] && x.sug[0].prioridade === 1) ? x.sug[0].titulo : '') + '</td></tr>';
    if (s.semana.pedidos.length) {
      h += '<tr><td colspan="7" style="border-left:4px solid ' + C.AMBAR + ';background:#FDF3E1">Pedidos ao mentor: ' + escHtml_(s.semana.pedidos.slice(-3).join(' / ')) + '</td></tr>';
    }
  });
  h += '</table>';
  MailApp.sendEmail({
    to: JE.EMAILS_EQUIPE.join(','), subject: 'Juris Elite · Mentoria · Resumo das 5h (' + isoBR_(hoje_()) + ')', name: JE.REMETENTE,
    htmlBody: moldeEmail_('Resumo diário da mentoria', linhas.length + ' mentorando(s) ativo(s)', h)
  });
}

/** Aviso imediato quando o aluno escreve um pedido ao mentor. */
function avisarPedidoMentor_(m, c) {
  try {
    if (!limite_('aviso_pedido_' + m['ID'], 5, 21600)) return;
    const h = '<p><strong>' + escHtml_(m['ID'] + ' ' + m['Nome']) + '</strong> enviou um pedido no check-in de ' + isoBR_(c.data) + '.</p>' +
      '<p>Para: <strong>' + escHtml_(c.destinatario) + '</strong></p>' +
      '<div style="border-left:4px solid ' + JE.COR.AMBAR + ';background:' + JE.COR.CREME_FUNDO + ';padding:10px 14px">' + escHtml_(c.pedido) + '</div>' +
      (c.dificuldade ? '<p>Maior dificuldade do dia: ' + escHtml_(c.dificuldade) + '</p>' : '') +
      '<p>' + botaoHtml_('Abrir planilha do aluno', m['Planilha URL'], false) + '</p>';
    MailApp.sendEmail({
      to: JE.EMAILS_EQUIPE.join(','), subject: 'Mentoria · Pedido de ' + m['Primeiro nome'] + ' (' + m['ID'] + ') para ' + c.destinatario,
      name: JE.REMETENTE, htmlBody: moldeEmail_('Pedido ao mentor', m['Linha'] || '', h)
    });
  } catch (e) { log_('ERRO', 'avisarPedidoMentor_', String(e)); }
}

/** Aviso à equipe quando entra mentorando novo (com o link pessoal para repassar ao aluno). */
function avisarEquipeNovos_(novos) {
  try {
    let h = '<p>Planilhas novas encontradas na pasta de mentorandos e cadastradas automaticamente.</p>';
    novos.forEach(function (n) {
      h += '<div style="border:1px solid ' + JE.COR.BORDA + ';padding:10px 14px;margin:8px 0">' +
        '<strong>' + escHtml_(n.id + ' · ' + n.nome) + '</strong><br>Código de acesso: <strong>' + escHtml_(n.codigo) + '</strong><br>' +
        (n.link ? 'Link pessoal: <a href="' + escHtml_(n.link) + '">' + escHtml_(n.link) + '</a><br>' : 'Link pessoal: configure URL_FORMULARIO e rode registrarMentorandos().<br>') +
        '<a href="' + escHtml_(n.planilha) + '">Planilha</a></div>';
    });
    h += '<p>Próximo passo: preencher o e-mail do aluno na aba Mentorandos da Central e enviar o link pessoal pelo WhatsApp.</p>';
    MailApp.sendEmail({
      to: JE.EMAILS_EQUIPE.join(','), subject: 'Mentoria · ' + novos.length + ' mentorando(s) novo(s) cadastrado(s)', name: JE.REMETENTE,
      htmlBody: moldeEmail_('Mentorando novo na Central', '', h)
    });
  } catch (e) { log_('ERRO', 'avisarEquipeNovos_', String(e)); }
}
