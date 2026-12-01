/**
 * JURIS ELITE · Central de Mentorandos
 * Registra cada planilha individual da pasta de mentorandos, gera o código de acesso pessoal
 * e guarda o histórico bruto de check-ins.
 */

/** Pasta onde nascem a Central e a pasta de sincronização (privada por padrão). */
function pastaCentral_() {
  const id = prop_('PASTA_CENTRAL_ID', '');
  return id ? DriveApp.getFolderById(id) : DriveApp.getRootFolder();
}

/** Abre (ou cria) a planilha Central. */
function central_() {
  const id = prop_('CENTRAL_ID', '');
  if (id) {
    try { return SpreadsheetApp.openById(id); } catch (e) { /* recriada abaixo */ }
  }
  const ss = SpreadsheetApp.create(JE.NOME_CENTRAL);
  if (prop_('PASTA_CENTRAL_ID', '')) {
    // SpreadsheetApp.create nasce na raiz; só move se houver pasta indicada
    DriveApp.getFileById(ss.getId()).moveTo(pastaCentral_());
  }
  setProp_('CENTRAL_ID', ss.getId());

  const A = JE.ABAS_CENTRAL, C = JE.CABECALHOS;
  const primeira = ss.getSheets()[0];
  primeira.setName(A.MENTORANDOS);
  primeira.getRange(1, 1, 1, C.MENTORANDOS.length).setValues([C.MENTORANDOS]);
  estiloCabecalho_(primeira.getRange(1, 1, 1, C.MENTORANDOS.length));
  primeira.setFrozenRows(1);
  aba_(ss, A.CHECKINS, C.CHECKINS);
  aba_(ss, A.FILA, C.FILA);
  aba_(ss, A.RETORNO, C.RETORNO);
  aba_(ss, A.LOG, C.LOG);
  return ss;
}

/** Pasta JE_SYNC_GEMINI (documentos que o Gemini lê às 4h e onde devolve a análise). */
function pastaSync_() {
  const id = prop_('PASTA_SYNC_ID', '');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* recriada abaixo */ }
  }
  const base = pastaCentral_();
  const it = base.getFoldersByName(JE.NOME_PASTA_SYNC);
  const pasta = it.hasNext() ? it.next() : base.createFolder(JE.NOME_PASTA_SYNC);
  setProp_('PASTA_SYNC_ID', pasta.getId());
  return pasta;
}

function abaMentorandos_() {
  const sh = central_().getSheetByName(JE.ABAS_CENTRAL.MENTORANDOS);
  // garante colunas acrescentadas em versões novas sem apagar as antigas
  const cab = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  JE.CABECALHOS.MENTORANDOS.forEach(function (c) {
    if (cab.indexOf(c) < 0) {
      const col = sh.getLastColumn() + 1;
      sh.getRange(1, col).setValue(c);
      estiloCabecalho_(sh.getRange(1, col));
      cab.push(c);
    }
  });
  return sh;
}

/** Lista de mentorandos como objetos. */
function mentorandos_(soAtivos) {
  return lerObjetos_(abaMentorandos_()).filter(function (m) {
    if (!m['ID'] || !m['Planilha ID']) return false;
    return soAtivos ? String(m['Ativo']).toUpperCase() !== 'NÃO' : true;
  });
}

/** Busca o mentorando pelo código de acesso (comparação sem caixa e sem espaços). */
function mentorandoPorCodigo_(codigo) {
  const alvo = String(codigo || '').toUpperCase().replace(/\s/g, '');
  if (!/^JE-[A-Z0-9]{8}$/.test(alvo)) return null;
  const lista = mentorandos_(true);
  for (let i = 0; i < lista.length; i++) {
    if (String(lista[i]['Código de acesso']).toUpperCase() === alvo) return lista[i];
  }
  return null;
}

/** Grava campos de um mentorando (pelo número da linha). */
function atualizarMentorando_(m, campos) {
  const sh = abaMentorandos_();
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  Object.keys(campos).forEach(function (k) {
    const col = cab.indexOf(k);
    if (col >= 0) sh.getRange(m._linha, col + 1).setValue(campos[k]);
  });
}

/** Código de acesso: JE- + 8 caracteres sem letras ambíguas (sem 0, O, 1, I, L). */
function novoCodigo_(existentes) {
  const alfa = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let cod;
  do {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now());
    cod = 'JE-';
    for (let i = 0; i < 8; i++) cod += alfa.charAt((bytes[i] + 256) % alfa.length);
  } while (existentes.indexOf(cod) >= 0);
  return cod;
}

/** "Planejamento Individualizado - Luís Fernando ... (Guimarães) | GMM Marabá" -> partes. */
function lerTituloPlanilha_(titulo) {
  const t = String(titulo);
  const m = t.match(/Planejamento Individualizado\s*[-:]\s*(.+?)\s*(?:\((.+?)\))?\s*(?:\|\s*(.+))?$/i);
  if (!m) return null;
  const nome = m[1].trim();
  return {
    nome: nome,
    apelido: m[2] ? m[2].trim() : '',
    primeiroNome: nome.split(/\s+/)[0],
    linha: m[3] ? m[3].trim() : ''
  };
}

function linkPessoal_(codigo) {
  const base = prop_('URL_FORMULARIO', '');
  if (!base) return '';
  return base.replace(/\/?$/, '/') + '?m=' + encodeURIComponent(codigo);
}

/**
 * Varre a pasta de mentorandos e cadastra toda planilha "Planejamento Individualizado - ..." ainda não registrada.
 * Roda na instalação e todo dia às 3h30 (aluno novo entra sozinho).
 * Devolve a lista de novos cadastros.
 */
function registrarMentorandos() {
  const sh = abaMentorandos_();
  const atuais = mentorandos_(false);
  const ids = atuais.map(function (m) { return String(m['Planilha ID']); });
  const codigos = atuais.map(function (m) { return String(m['Código de acesso']); });
  let seq = atuais.reduce(function (mx, m) {
    const n = Number(String(m['ID']).replace(/\D/g, ''));
    return isFinite(n) && n > mx ? n : mx;
  }, 0);

  const novos = [];
  const it = DriveApp.getFolderById(JE.PASTA_MENTORANDOS_ID).getFilesByType(MimeType.GOOGLE_SHEETS);
  while (it.hasNext()) {
    const f = it.next();
    if (ids.indexOf(f.getId()) >= 0) continue;
    const info = lerTituloPlanilha_(f.getName());
    if (!info) continue; // só entram planilhas no padrão de nome da casa
    seq += 1;
    const id = 'M-' + String(seq).padStart(3, '0');
    const cod = novoCodigo_(codigos);
    codigos.push(cod);
    const prova = JE.PROVAS[info.linha] || '';
    const linha = JE.CABECALHOS.MENTORANDOS.map(function (c) {
      switch (c) {
        case 'ID': return id;
        case 'Nome': return info.nome;
        case 'Primeiro nome': return info.primeiroNome;
        case 'Código de acesso': return cod;
        case 'Link pessoal': return linkPessoal_(cod);
        case 'Planilha ID': return f.getId();
        case 'Planilha URL': return f.getUrl();
        case 'Linha': return info.linha;
        case 'Data da prova': return prova ? isoBR_(prova) : '';
        case 'Ativo': return 'SIM';
        case 'Sequência (dias)': return 0;
        case 'Cadastrado em': return agora_();
        default: return '';
      }
    });
    sh.appendRow(linha);
    novos.push({ id: id, nome: info.nome, codigo: cod, link: linkPessoal_(cod), planilha: f.getUrl() });
    try { prepararPlanilhaAluno_(SpreadsheetApp.openById(f.getId())); } catch (e) { log_('ERRO', 'registrarMentorandos', f.getName() + ': ' + e); }
  }

  // completa links que ficaram vazios antes de a URL do formulário ser configurada
  if (prop_('URL_FORMULARIO', '')) {
    mentorandos_(false).forEach(function (m) {
      if (!m['Link pessoal'] && m['Código de acesso']) atualizarMentorando_(m, { 'Link pessoal': linkPessoal_(m['Código de acesso']) });
    });
  }

  if (novos.length) {
    log_('INFO', 'registrarMentorandos', novos.length + ' mentorando(s) novo(s): ' + novos.map(function (n) { return n.id; }).join(', '));
    avisarEquipeNovos_(novos);
  }
  return novos;
}

/** Gera um código novo para um mentorando (ex.: código vazou). Uso: regerarCodigo('M-001'). */
function regerarCodigo(id) {
  const lista = mentorandos_(false);
  const m = lista.filter(function (x) { return x['ID'] === id; })[0];
  if (!m) throw new Error('Mentorando não encontrado: ' + id);
  const cod = novoCodigo_(lista.map(function (x) { return String(x['Código de acesso']); }));
  atualizarMentorando_(m, { 'Código de acesso': cod, 'Link pessoal': linkPessoal_(cod) });
  log_('INFO', 'regerarCodigo', id + ' recebeu código novo');
  return cod;
}

/** Guarda o check-in bruto na Central (trilha de auditoria). */
function registrarCheckinCentral_(m, c, sugestoes) {
  const sh = aba_(central_(), JE.ABAS_CENTRAL.CHECKINS, JE.CABECALHOS.CHECKINS);
  sh.appendRow([
    agora_(), m['ID'], m['Primeiro nome'], isoBR_(c.data), c.tipoDiaRotulo, c.horasPlanejadas,
    c.horasLiquidas, JSON.stringify(c.blocos), c.totalQuestoes, c.totalAcertos, pctTxt_(c.totalAcertos, c.totalQuestoes),
    c.revisoesFeitas.length, c.sono, c.energia, c.foco, c.celularLonge ? 'SIM' : 'NÃO', c.taf.minutos,
    c.dificuldade, c.pegadinha, c.vitoria, c.pedido, c.destinatario,
    sugestoes.map(function (s) { return s.titulo; }).join(' | ')
  ]);
}
