/**
 * JURIS ELITE · Mentoria · Sincronização do Check-in Diário
 * Prof. Walter Ruiz e Prof. Diego Souza
 *
 * Arquivo de configuração. Tudo o que muda de uma instalação para outra fica aqui
 * ou em Propriedades do script (Configurações do projeto > Propriedades do script).
 *
 * Propriedades do script reconhecidas:
 *   URL_FORMULARIO   endereço da página no GitHub Pages (ex.: https://usuario.github.io/juris-elite-mentoria/)
 *   GEMINI_API_KEY   chave da API do Gemini (Google AI Studio). Opcional: sem ela, o cruzamento usa só as regras do método.
 *   GEMINI_MODELO    modelo do Gemini. Opcional (padrão em JE.GEMINI_MODELO_PADRAO).
 *   PASTA_CENTRAL_ID pasta onde nascem a Central e a pasta JE_SYNC_GEMINI. Opcional: sem ela, ficam
 *                    na raiz do Meu Drive de quem instala (recomendado: a Central guarda e-mail e código
 *                    de acesso dos alunos e não deve ficar em pasta compartilhada).
 *   CENTRAL_ID       criada automaticamente pelo instalar().
 *   PASTA_SYNC_ID    criada automaticamente pelo instalar().
 */

const JE = {
  VERSAO: '1.0.0',
  TZ: 'America/Belem', // Marabá-PA (UTC-3, sem horário de verão)

  // Pasta de mentorandos (ALUNOS - PLANEJAMENTO E ORGANIZAÇÃO DO CONTEÚDO)
  PASTA_MENTORANDOS_ID: '1ZgVcIHwgO7xso7bd3XMXgyE060lheByc',
  // Pasta geral de execução do projeto JURIS ELITE (referência; a Central NÃO nasce aqui, ver PASTA_CENTRAL_ID)
  PASTA_PROJETO_ID: '19htJIcxmLLVO2cVrsQZhmkoUb9tPrq7O',

  NOME_CENTRAL: 'JE · Central de Mentorandos (Sincronização)',
  NOME_PASTA_SYNC: 'JE_SYNC_GEMINI',
  NOME_DOC_CRUZAMENTO: 'JE_SYNC · Cruzamento do dia (leitura do Gemini às 4h)',
  NOME_DOC_RETORNO: 'JE_SYNC · Retorno do Gemini',

  EMAILS_EQUIPE: ['juriselite.dw@gmail.com', 'delta.walterruiz@gmail.com'],
  WHATSAPP: '5594991277972',
  REMETENTE: 'Juris Elite · Mentoria',

  // Horários (fuso de Marabá). O Apps Script dispara com precisão de cerca de 15 minutos.
  HORA_SNAPSHOT: 3, MINUTO_SNAPSHOT: 30,   // prepara os dados antes do Gemini das 4h
  HORA_CRUZAMENTO: 4, MINUTO_CRUZAMENTO: 40, // lê o retorno do Gemini das 4h (ou chama a API, se houver chave)
  HORA_ENVIO: 5, MINUTO_ENVIO: 0,           // atualização diária ao aluno

  GEMINI_MODELO_PADRAO: 'gemini-2.5-flash',

  // Datas de prova conhecidas por linha de produto (do edital oficial).
  // Para OAB e demais carreiras, preencha a coluna "Data da prova" na aba Mentorandos.
  PROVAS: {
    'GMM Marabá': '2027-01-24' // Edital 01/2026-GMM, prova objetiva em 24/01/2027
  },

  REVISAO_ETAPAS: [1, 7, 30], // revisão espaçada: D+1, D+7, D+30
  MAX_MATERIAS_CICLO: 5,      // regra da casa: no máximo cinco matérias por ciclo semanal

  ABAS_CENTRAL: {
    MENTORANDOS: 'Mentorandos',
    CHECKINS: 'Checkins',
    FILA: 'Fila_Gemini',
    RETORNO: 'Retorno_Gemini',
    LOG: 'Log'
  },
  ABAS_ALUNO: {
    REGISTRO: 'Registro_Diario',
    REVISOES: 'Revisoes_Programadas',
    SIMULADOS: 'Simulados_Semanais',
    PAINEL: 'Painel_Mentoria',
    // abas já existentes no modelo da casa (lidas e atualizadas, nunca apagadas)
    PERFIL: 'Perfil_e_Rotina',
    DIAGNOSTICO: 'Diagnostico_Simulado_100Q',
    ESCADA: 'Escada_Prioridades',
    CRONOGRAMA: 'Cronograma_Semanal_12x36',
    CHECKLIST: 'Checklist_Edital_Questoes'
  },

  CABECALHOS: {
    MENTORANDOS: ['ID', 'Nome', 'Primeiro nome', 'E-mail', 'WhatsApp', 'Código de acesso', 'Link pessoal',
      'Planilha ID', 'Planilha URL', 'Linha', 'Data da prova', 'Ativo', 'Último check-in', 'Sequência (dias)', 'Cadastrado em',
      'Consentimento em', 'Mentor principal'],
    CHECKINS: ['Recebido em', 'ID', 'Primeiro nome', 'Data de referência', 'Tipo de dia', 'Horas planejadas',
      'Horas líquidas', 'Blocos (JSON)', 'Questões', 'Acertos', '% Acerto', 'Revisões feitas', 'Sono (h)', 'Energia',
      'Foco', 'Celular longe', 'TAF (min)', 'Maior dificuldade', 'Pegadinha anotada', 'Vitória do dia',
      'Pedido ao mentor', 'Destinatário', 'Sugestões'],
    FILA: ['Data', 'ID', 'Primeiro nome', 'Snapshot (JSON)', 'Status', 'Processado em'],
    RETORNO: ['Data', 'ID', 'Primeiro nome', 'Recomendação', 'Fonte', 'Gerado em'],
    LOG: ['Quando', 'Nível', 'Função', 'Mensagem'],
    REGISTRO: ['Data', 'Tipo de dia', 'Horas planejadas', 'Horas líquidas', '% da meta', 'Disciplinas estudadas',
      'Questões', 'Acertos', '% Acerto', 'Revisões feitas', 'Sono (h)', 'Energia (1-5)', 'Foco (1-5)',
      'Celular longe', 'TAF (min)', 'Maior dificuldade', 'Pegadinha anotada', 'Vitória do dia', 'Pedido ao mentor',
      'Registrado em', 'Tarefas do dia cumpridas', 'Lei seca (min)', 'Caderno de erros', 'Tópicos (JSON)'],
    REVISOES: ['Data prevista', 'Disciplina', 'Tópico', 'Etapa', 'Estudado em', 'Status', 'Feita em'],
    SIMULADOS: ['Data', 'Disciplina', 'Questões', 'Acertos', '% Acerto', 'Peso', 'Nota projetada', 'Registrado em']
  },

  COR: {
    MARINHO: '#10283F', MARINHO_CLARO: '#1B3F61', OURO: '#B89A63', OURO_CLARO: '#D4BC8E', OURO_TEXTO: '#7B6338',
    AMBAR: '#E4A139', CREME: '#F4F0E8', CREME_FUNDO: '#FBF9F5', BORDA: '#E3DCCD',
    GRAFITE: '#24282C', GRAFITE_SUAVE: '#55606B', ALERTA: '#C0392B', ALERTA_FUNDO: '#FBEAE7',
    ACERTO: '#1E7A54', ACERTO_FUNDO: '#E7F4EE'
  }
};

/** Lê uma propriedade do script, com valor padrão. */
function prop_(chave, padrao) {
  const v = PropertiesService.getScriptProperties().getProperty(chave);
  return (v === null || v === undefined || v === '') ? padrao : v;
}

/** Grava uma propriedade do script. */
function setProp_(chave, valor) {
  PropertiesService.getScriptProperties().setProperty(chave, String(valor));
}
