/**
 * JURIS ELITE · Instalação e rotinas agendadas (gatilhos de tempo do Apps Script, fuso de Marabá)
 *
 *   03h30  rotina0330  cadastra planilhas novas, atualiza painéis e monta o documento que o Gemini lê às 4h
 *   04h40  rotina0440  lê a análise do Gemini (Doc de retorno ou API) e grava no painel de cada aluno
 *   05h00  rotina0500  atualiza o painel com o plano do dia e envia o e-mail ao aluno e o resumo à equipe
 *
 * Instalação (uma vez): rode instalar() no editor e autorize.
 */

/** Instalação completa: Central, pasta de sincronização, cadastro dos alunos e gatilhos. */
function instalar() {
  central_();
  pastaSync_();
  const novos = registrarMentorandos();
  instalarGatilhos();
  const msg = 'Instalação concluída. Central: ' + central_().getUrl() + ' | Pasta JE_SYNC_GEMINI: ' + pastaSync_().getUrl() +
    ' | Mentorandos novos: ' + novos.length + (prop_('URL_FORMULARIO', '') ? '' : ' | ATENÇÃO: defina a propriedade URL_FORMULARIO e rode registrarMentorandos() para gerar os links pessoais.');
  log_('INFO', 'instalar', msg);
  console.log(msg);
  return msg;
}

/** Recria os três gatilhos diários (apaga só os deste projeto). */
function instalarGatilhos() {
  const nossos = ['rotina0330', 'rotina0440', 'rotina0500'];
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (nossos.indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('rotina0330').timeBased().atHour(JE.HORA_SNAPSHOT).nearMinute(JE.MINUTO_SNAPSHOT).everyDays(1).inTimezone(JE.TZ).create();
  ScriptApp.newTrigger('rotina0440').timeBased().atHour(JE.HORA_CRUZAMENTO).nearMinute(JE.MINUTO_CRUZAMENTO).everyDays(1).inTimezone(JE.TZ).create();
  ScriptApp.newTrigger('rotina0500').timeBased().atHour(JE.HORA_ENVIO).nearMinute(JE.MINUTO_ENVIO).everyDays(1).inTimezone(JE.TZ).create();
  log_('INFO', 'instalarGatilhos', 'Gatilhos diários: 03h30, 04h40 e 05h00 (' + JE.TZ + ')');
}

/** Percorre os alunos ativos com tratamento de erro individual (um aluno com problema não trava os outros). */
function paraCadaAluno_(fn) {
  const iso = hoje_();
  const out = [];
  mentorandos_(true).forEach(function (m) {
    try {
      const ss = SpreadsheetApp.openById(m['Planilha ID']);
      prepararPlanilhaAluno_(ss);
      const s = snapshotAluno_(ss, m, iso);
      const x = { m: m, ss: ss, s: s };
      fn(x);
      out.push(x);
    } catch (e) {
      log_('ERRO', 'paraCadaAluno_', m['ID'] + ': ' + String(e && e.stack || e));
    }
  });
  return out;
}

function rotina0330() {
  registrarMentorandos();
  const lista = paraCadaAluno_(function (x) {
    x.sug = gerarSugestoes_(x.s, 'email');
    escreverPainel_(x.ss, x.s, x.sug, '');
    atualizarMentorando_(x.m, { 'Sequência (dias)': x.s.sequencia });
  });
  prepararCruzamento_(lista);
  log_('INFO', 'rotina0330', lista.length + ' aluno(s) preparados para o Gemini');
}

function rotina0440() {
  const mapa = lerRetornoGemini_();
  if (!Object.keys(mapa).length) return;
  paraCadaAluno_(function (x) {
    if (!mapa[x.s.id]) return;
    escreverPainel_(x.ss, x.s, gerarSugestoes_(x.s, 'email'), mapa[x.s.id]);
  });
}

function rotina0500() {
  const enviarAluno = String(prop_('ENVIAR_EMAIL_ALUNO', 'SIM')).toUpperCase() !== 'NÃO';
  let enviados = 0;
  const lista = paraCadaAluno_(function (x) {
    x.sug = gerarSugestoes_(x.s, 'email');
    const gem = retornoGeminiDoDia_(x.s.id, x.s.data);
    escreverPainel_(x.ss, x.s, x.sug, gem);
    const email = String(x.m['E-mail'] || '').trim();
    if (enviarAluno && email && x.m['Consentimento em'] && /@/.test(email)) {
      if (MailApp.getRemainingDailyQuota() < 3) { log_('AVISO', 'rotina0500', 'Cota diária de e-mail esgotada'); return; }
      emailDiarioAluno_(x.m, x.s, x.sug, gem);
      enviados += 1;
    }
  });
  if (String(prop_('ENVIAR_RESUMO_EQUIPE', 'SIM')).toUpperCase() !== 'NÃO') emailResumoEquipe_(lista);
  log_('INFO', 'rotina0500', lista.length + ' painel(is) atualizados, ' + enviados + ' e-mail(s) enviados');
}

/* ------------------------------------------------------------------ testes manuais no editor */

/** Mostra no registro de execução o que o formulário receberia para o primeiro aluno (não grava nada além das abas do script). */
function testarPerfilPrimeiroAluno() {
  const m = mentorandos_(true)[0];
  if (!m) throw new Error('Nenhum mentorando ativo. Rode instalar().');
  const r = doGet({ parameter: { acao: 'perfil', m: m['Código de acesso'] } });
  console.log(r.getContent());
}

/** Roda as três rotinas em sequência, agora (útil para conferir antes de deixar no automático). */
function testarRotinasAgora() {
  rotina0330();
  rotina0440();
  rotina0500();
}

/** Lista os gatilhos ativos deste projeto. */
function verGatilhos() {
  ScriptApp.getProjectTriggers().forEach(function (t) { console.log(t.getHandlerFunction() + ' · ' + t.getEventType()); });
}
