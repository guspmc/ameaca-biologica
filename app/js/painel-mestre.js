'use strict';
/* Extensão independente do Painel do Mestre. Regras: Arquivo do Jogador p. 76 e Arquivo do Mestre p. 14. */
const renderizarMesaBase = renderizarMesa;
const carregarMesaAtualBase = carregarMesaAtual;
let combateMestre=null, carregandoCombate=false, salvandoCombate=false, conflitoCombate=false;
let salvarCombatePendente=false, salvarCombatePendenteMesaId=null;

// O snapshot local mantém o estado do Mestre durante quedas de conexão.
// Cada operação recebe o ID da Mesa capturado no início; respostas atrasadas
// nunca podem gravar o estado de uma Mesa na chave ou na tela de outra.
function chaveCombateOffline(mesaId=estado.mesaId){return 'ab-combate-mestre:'+String(mesaId||'');}
function guardarCombateOffline(pendente=true,mesaId=estado.mesaId,estadoCombate=combateMestre){
  if(!estadoCombate||!mesaId)return false;
  try{localStorage.setItem(chaveCombateOffline(mesaId),JSON.stringify({estado:estadoCombate,pendente:!!pendente,atualizadoEm:new Date().toISOString()}));return true;}
  catch{return false;}
}
function envelopeCombateOffline(mesaId=estado.mesaId){
  try{const bruto=localStorage.getItem(chaveCombateOffline(mesaId));if(!bruto)return null;const salvo=JSON.parse(bruto);
    // Compatibilidade com snapshots antigos, que ainda não tinham metadados.
    return salvo&&salvo.estado&&typeof salvo.estado==='object'?salvo:{estado:salvo,pendente:true};
  }catch{return null;}
}
function lerCombateOffline(mesaId=estado.mesaId){const salvo=envelopeCombateOffline(mesaId);return salvo?.estado||null;}
function combateOfflinePendente(mesaId=estado.mesaId){return envelopeCombateOffline(mesaId)?.pendente===true;}
function limparCombateOffline(mesaId=estado.mesaId){try{localStorage.removeItem(chaveCombateOffline(mesaId));}catch{}}

function painelMestreEmEdicao(){
  const raiz=$('bloco-combate-mestre'),ativo=document.activeElement;
  return Boolean(raiz&&ativo&&raiz.contains(ativo)&&['INPUT','TEXTAREA','SELECT'].includes(ativo.tagName));
}
const CONDICOES_OFICIAIS_AB = [
  {nome:'Nível Negativo',tipo:'progressao',pagina:101,efeito:'Perda de 1 Nível por Morte: a Personagem retorna à última Sala de Descanso visitada e reverte os benefícios daquele nível.',duracao:'Permanece até a progressão recuperar o Nível perdido.'},
  {nome:'Penalidade por Morte no Nível 1',tipo:'progressao',pagina:101,efeito:'No Nível 1, em vez de cair para o Nível 0, a Personagem sofre −2 em Testes de Atributo, Perícia e Ataque.',duracao:'Até subir de Nível.'},
  {nome:'Agarrado',pagina:81,efeito:'Movimento passa a 0 e não pode receber bônus de Movimento. A criatura que agarra pode arrastar o alvo com Movimento pela metade, salvo alvo 2+ categorias menor.',duracao:'Termina se quem agarra ficar Incapacitado, se o alvo sair do alcance por efeito externo ou se o alvo escapar usando sua Ação e Atletismo/Reflexos contra a DT original do Agarrão.'},
  {nome:'Amedrontado',pagina:81,efeito:'Tem Desvantagem em testes aplicáveis enquanto perceber a fonte do medo, tenta se afastar/fugir dela e não pode se aproximar voluntariamente.',duracao:'Conforme a fonte do medo.'},
  {nome:'Atordoado',pagina:81,efeito:'Não pode realizar Ações, Reações ou Movimento. Ataques e Manobras ofensivas resistidas contra o alvo recebem Vantagem.',duracao:'Conforme a fonte; algumas Habilidades usam até o início/fim de turno indicado.'},
  {nome:'Caído',pagina:81,efeito:'Só pode se deslocar Rastejando. Levantar custa metade do Movimento. Seus Ataques têm Desvantagem; Ataques Corpo a Corpo contra você têm Vantagem e Ataques à distância contra você têm Desvantagem. Com Movimento 0, não pode se levantar.',duracao:'Até se levantar ou outro efeito remover.'},
  {nome:'Cego',pagina:82,efeito:'Tem Desvantagem em seus Ataques; Ataques contra ele têm Vantagem; falha automaticamente em testes que dependam exclusivamente de visão.',duracao:'Conforme a fonte.'},
  {nome:'Colapso Viral',pagina:82,efeito:'Consequência de atingir a BI Máxima. Ver “Colapso”, Capítulo 5 — Bio-Infecção.',duracao:'—'},
  {nome:'Corrosão',pagina:82,efeito:'A pele e tecidos sofrem ação corrosiva. Causa 1d4 de Dano ao final de cada turno.',duracao:'Se a fonte não definir duração, dura até ser encerrada por um Teste bem-sucedido ou pela duração específica da fonte. No início do turno, faça Fortitude DT 12; em sucesso, a Corrosão termina imediatamente e não causa seu Dano naquele turno. Em falha, ela permanece e causa 1d4 de Dano ao final do turno. Fora de combate, causa Dano uma única vez por exposição, salvo regra específica.'},
  {nome:'Cabeça Carmesim',pagina:82,efeito:'Transformação posterior de um Zumbi. Ver “Crimson”, Capítulo 5 — Bio-Infecção.',duracao:'—'},
  {nome:'Desacordado',pagina:82,efeito:'A personagem fica inconsciente: não realiza Ações ou Reações e não percebe conscientemente o ambiente. Ver “0 PV”, Capítulo 4 — Regras e Combate. Ver “Colapso”, Capítulo 5 — Bio-Infecção.',duracao:'Em 0 PV, segue Testes de Reanimação. Outras fontes determinam como despertar.'},
  {nome:'Desorientado',pagina:82,efeito:'Não pode usar Atacar, tem Desvantagem em Testes de Perícia e perde a contribuição de AGI na Defesa.',duracao:'Conforme a fonte.'},
  {nome:'Enfraquecido',pagina:82,efeito:'Desvantagem em Testes baseados em FOR e em Fortitude.',duracao:'A fonte determina duração e cura.'},
  {nome:'Exposto',pagina:82,efeito:'Sofre -2 na Defesa. Exposto não impõe penalidade em Ataques, Perícias, Reações ou outros valores.',duracao:'Quando causado por Falha Crítica, dura até o final do próximo turno da criatura.'},
  {nome:'Imobilizado',pagina:82,efeito:'Movimento 0; Desvantagem nos próprios Ataques; Ataques contra o alvo têm Vantagem; Desvantagem em Reflexos.',duracao:'Conforme a fonte.'},
  {nome:'Incapacitado',pagina:82,efeito:'Não pode realizar Ações nem Reações.',duracao:'Conforme a fonte.'},
  {nome:'Intoxicado',pagina:82,efeito:'Movimento reduzido em 3 m. Desvantagem em Testes de Ataque e Testes de Perícia. Testes de Atributo permanecem normais.',duracao:'Conforme a fonte.'},
  {nome:'Queimadura',pagina:83,efeito:'O corpo está em chamas. Sofre 1d6 de Dano ao final de cada turno.',duracao:'Se a fonte não definir duração, dura 1d4 rodadas. No início de cada turno, Reflexos DT 12 apaga completamente as chamas em sucesso. Fora de combate, aplica o Dano apenas uma vez.'},
  {nome:'Surdo',pagina:83,efeito:'Falha automaticamente em testes que dependam exclusivamente de audição.',duracao:'Conforme a fonte.'},
  {nome:'Surpreendido',pagina:83,efeito:'No primeiro turno em que estiver Surpreendido, não pode se mover nem realizar Ações. Enquanto estiver Surpreendido, não pode usar Reações nem gastar SA.',duracao:'Normalmente termina ao fim do primeiro turno da própria criatura, salvo efeito específico.'},
  {nome:'Vulnerável',pagina:83,efeito:'Uma criatura fica Vulnerável enquanto seus PV atuais forem iguais ou inferiores a 1/5 dos PV máximos. A condição habilita efeitos específicos, como Morte Instantânea por Finalizar, Pisão ou propriedades de armas; ela não derrota nem mata o alvo por si só.',duracao:'Dura enquanto os PV permanecerem em 1/5 do máximo ou menos, salvo regra específica.'},
  {nome:'Infectado Especial',pagina:83,efeito:'Transformação causada pela Bio-Infecção. Ver “Infectado”, Capítulo 5 — Bio-Infecção.',duracao:'—'}
];
function duracaoInicialCondicao(){
  // A referência do livro explica a regra geral; o campo de duração registra
  // somente o término específico desta aplicação da condição.
  return '';
}
function referenciaPaginaCondicao(item){
  return 'Arquivo do Jogador, p. '+item.pagina;
}
function apiPainelMestre(metodo='GET',corpo,mesaId=estado.mesaId) {
  return buscar(estado.base+'/api/painel-mestre/'+encodeURIComponent(mesaId)+'/combate',{
    method:metodo,headers:{Authorization:'Bearer '+estado.token,...(corpo?{'Content-Type':'application/json'}:{})},
    body:corpo?JSON.stringify(corpo):undefined
  });
}
async function carregarCombateMestre(silencioso=false,forcar=false) {
  const mesaIdDaOperacao=estado.mesaId;
  if(!mesaIdDaOperacao||estado.mesaAtual?.papel!=='mestre'||carregandoCombate||salvandoCombate||(!forcar&&(conflitoCombate||painelMestreEmEdicao())))return;
  if(estado.modo!=='local'){
    const local=lerCombateOffline(mesaIdDaOperacao);
    if(local&&estado.mesaId===mesaIdDaOperacao){combateMestre=local;desenharCombateMestre();}
    return;
  }
  const pendente=lerCombateOffline(mesaIdDaOperacao);
  if(pendente&&combateOfflinePendente(mesaIdDaOperacao)&&!conflitoCombate){
    if(estado.mesaId!==mesaIdDaOperacao)return;
    combateMestre=pendente;
    desenharCombateMestre();
    await salvarCombateMestre();
    return;
  }
  carregandoCombate=true;
  try{
    const r=await apiPainelMestre('GET',undefined,mesaIdDaOperacao);
    if(estado.mesaId!==mesaIdDaOperacao){
      guardarCombateOffline(false,mesaIdDaOperacao,r.combate);
      return;
    }
    combateMestre=r.combate;conflitoCombate=false;
    guardarCombateOffline(false,mesaIdDaOperacao,combateMestre);
    desenharCombateMestre();
  }catch(e){
    const local=lerCombateOffline(mesaIdDaOperacao);
    if(estado.mesaId===mesaIdDaOperacao){
      if(!combateMestre&&local){combateMestre=local;desenharCombateMestre();}
      if(!silencioso)mensagem($('aviso-mesa'),e.message,'aviso');
    }
  }finally{
    carregandoCombate=false;
    // Se a Mesa mudou durante a consulta, carrega a Mesa atualmente aberta.
    if(estado.mesaId&&estado.mesaId!==mesaIdDaOperacao&&estado.mesaAtual?.papel==='mestre'){
      carregarCombateMestre(true,true);
    }
  }
}
async function salvarCombateMestre() {
  if(!combateMestre)return;
  combateMestre.ordemManual=true; // o servidor mantém a ordem que o Mestre definiu (botão Ordenar)
  const mesaIdDaOperacao=estado.mesaId;
  if(!mesaIdDaOperacao)return;
  // Impede uma ação atrasada da tela anterior de gravar o snapshot antigo
  // sob o ID da Mesa recém-selecionada.
  if(combateMestre.mesaId&&String(combateMestre.mesaId)!==String(mesaIdDaOperacao))return;
  if(salvandoCombate){
    // Preserva o snapshot da Mesa que solicitou a nova gravação, mesmo que
    // a resposta da requisição anterior chegue depois de uma troca de Mesa.
    guardarCombateOffline(true,mesaIdDaOperacao,combateMestre);
    salvarCombatePendente=true;
    salvarCombatePendenteMesaId=mesaIdDaOperacao;
    return;
  }
  if(estado.modo!=='local'){
    const salvo=guardarCombateOffline(true,mesaIdDaOperacao,combateMestre);
    if(estado.mesaId===mesaIdDaOperacao){
      desenharCombateMestre();
      mensagem($('aviso-mesa'),salvo?'Alterações guardadas neste aparelho. Serão sincronizadas quando o servidor voltar.':'Não foi possível guardar as alterações offline neste navegador.','aviso');
    }
    return;
  }
  salvandoCombate=true;
  let erro=null,ultimaCopiaEnviada=null;
  try{
    do{
      salvarCombatePendente=false;
      salvarCombatePendenteMesaId=null;
      if(estado.mesaId!==mesaIdDaOperacao)break;
      const copia=JSON.parse(JSON.stringify(combateMestre));
      ultimaCopiaEnviada=copia;
      const r=await apiPainelMestre('PUT',copia,mesaIdDaOperacao);
      if(estado.mesaId!==mesaIdDaOperacao){
        const origemAindaPendente=salvarCombatePendente&&salvarCombatePendenteMesaId===mesaIdDaOperacao;
        if(!origemAindaPendente)guardarCombateOffline(false,mesaIdDaOperacao,r.combate||copia);
        break;
      }
      const houveEdicaoDuranteEnvio=JSON.stringify(combateMestre)!==JSON.stringify(copia);
      if(houveEdicaoDuranteEnvio){
        if(r.combate&&Number.isInteger(r.combate.versao))combateMestre.versao=r.combate.versao;
        guardarCombateOffline(true,mesaIdDaOperacao,combateMestre);
        salvarCombatePendente=true;
        salvarCombatePendenteMesaId=mesaIdDaOperacao;
      }else{
        combateMestre=r.combate;
        guardarCombateOffline(false,mesaIdDaOperacao,combateMestre);
      }
    }while(salvarCombatePendente&&salvarCombatePendenteMesaId===mesaIdDaOperacao);
  }catch(e){
    erro=e;
    if(e.status===409&&estado.mesaId===mesaIdDaOperacao)conflitoCombate=true;
    const origemAindaPendente=salvarCombatePendente&&salvarCombatePendenteMesaId===mesaIdDaOperacao;
    const snapshot=estado.mesaId===mesaIdDaOperacao?combateMestre:ultimaCopiaEnviada;
    if(snapshot&&!origemAindaPendente)guardarCombateOffline(true,mesaIdDaOperacao,snapshot);
  }finally{
    const mesaAtual=estado.mesaId;
    const salvarOutraMesa=Boolean(salvarCombatePendente&&salvarCombatePendenteMesaId===mesaAtual&&mesaAtual!==mesaIdDaOperacao);
    salvarCombatePendente=false;
    salvarCombatePendenteMesaId=null;
    salvandoCombate=false;
    if(mesaAtual===mesaIdDaOperacao){
      desenharCombateMestre();
      globalThis.restaurarPaginaPainelMestre?.(mesaIdDaOperacao);
      if(erro)mensagem($('aviso-mesa'),eStatusOffline(erro)?'Sem conexão com o servidor. Alterações guardadas neste aparelho e aguardam sincronização.':erro.message,eStatusOffline(erro)?'aviso':'erro');
    }
    if(salvarOutraMesa)salvarCombateMestre();
    else if(mesaAtual&&mesaAtual!==mesaIdDaOperacao&&estado.mesaAtual?.papel==='mestre')carregarCombateMestre(true,true);
  }
}
function eStatusOffline(erro){return !erro?.status||erro.status>=500;}
// Iniciativa: o Mestre digita o total (Jogadores rolam os próprios dados); criaturas podem rolar no modo Automático.
const iniciativaDefinida=p=>p.iniciativaDefinida===true||p.d20>0;
function ordenarCombateMestre(){
  combateMestre.participantes.sort((a,b)=>{
    const da=iniciativaDefinida(a)?1:0,db=iniciativaDefinida(b)?1:0;
    if(da!==db)return db-da;
    if(!da)return a.ordem-b.ordem; // sem Iniciativa definida: ordem de chegada
    return b.iniciativa-a.iniciativa||b.agi-a.agi||b.d20-a.d20||a.ordem-b.ordem;
  });
}
function novoIdCombate(){return (crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random()).slice(0,40);}
// Catálogo do Bestiário: recarrega sozinho se a primeira tentativa falhou.
let tentativasCatalogoCombate=0;
function preencherSeletorCriaturasCombate(){
  const seletor=$('combate-criatura-catalogo');
  if(!seletor)return;
  const atual=seletor.value;
  const catalogo=window.BESTIARIO_AB||[];
  seletor.replaceChildren();
  const vazio=document.createElement('option');vazio.value='';
  vazio.textContent=catalogo.length?'Escolher criatura…':'Carregando catálogo…';seletor.append(vazio);
  for(const criatura of catalogo){
    const op=document.createElement('option');op.value=criatura.id;op.textContent=criatura.nome+' · '+criatura.categoria;seletor.append(op);
  }
  seletor.value=atual;
  if(!catalogo.length&&tentativasCatalogoCombate<5&&typeof carregarBestiarioMestre==='function'){
    tentativasCatalogoCombate++;setTimeout(async()=>{await carregarBestiarioMestre();preencherSeletorCriaturasCombate();},1500*tentativasCatalogoCombate);
  }
}
function preencherSeletorPersonagensCombate(){
  const seletor=$('combate-personagem-catalogo');
  if(!seletor)return;
  const atual=seletor.value;
  seletor.replaceChildren();
  const vazio=document.createElement('option');vazio.value='';vazio.textContent='Escolher personagem…';seletor.append(vazio);
  const emCombate=new Set((combateMestre?.participantes||[]).map(p=>p.fichaId).filter(Boolean));
  for(const f of (resumoFichasMestre||[])){
    if(emCombate.has(String(f.id)))continue;
    const op=document.createElement('option');op.value=String(f.id);op.textContent=f.personagem+' ('+f.jogador+')';seletor.append(op);
  }
  seletor.value=atual;
}
function proximaOrdemCombate(){return combateMestre.participantes.reduce((maior,p)=>Math.max(maior,Number.isInteger(p.ordem)?p.ordem:-1),-1)+1;}
function participanteDeCriatura(criatura,nome,ordem){
  return {id:novoIdCombate(),nome,tipo:'criatura',agi:criatura.atributos.agi,bonusIniciativa:criatura.iniciativa,d20:0,iniciativa:0,iniciativaDefinida:false,
    criaturaId:criatura.id,pvAtual:criatura.categoria==='Perseguidor'?criatura.pvPerseguicao:criatura.pv,
    pvMaximo:criatura.categoria==='Perseguidor'?criatura.pvPerseguicao:criatura.pv,defesa:criatura.defesa,movimento:criatura.movimento,
    ...(criatura.categoria==='Perseguidor'?{perseguidor:true,fase:'perseguicao',pvPerseguicaoMaximo:criatura.pvPerseguicao,proximidadePerseguidor:5,
      pvCombateMaximo:(window.BESTIARIO_AB||[]).find(x=>x.id===criatura.formaCombateId)?.pv||null}:{}),
    entradaTardia:combateMestre.combateAtivo,ordem};
}
function nomeLivreCombate(base,extras=[]){
  const usado=n=>combateMestre.participantes.some(p=>p.nome.toLocaleLowerCase('pt-BR')===n.toLocaleLowerCase('pt-BR'))||extras.some(p=>p.nome.toLocaleLowerCase('pt-BR')===n.toLocaleLowerCase('pt-BR'));
  let nome=base,n=2;while(usado(nome)){nome=base+' '+n;n++;}return nome;
}
function prepararEncontroNoCombate(encontro){
  if(!combateMestre||!Array.isArray(encontro?.criaturas)){mensagem($('aviso-mesa'),'Não foi possível preparar este encontro.','erro');return;}
  const catalogo=window.BESTIARIO_AB||[];
  const novas=[];
  for(const entrada of encontro.criaturas){
    const criatura=catalogo.find(x=>x.id===entrada.id);
    if(!criatura)continue;
    const quantidade=Math.max(1,Math.min(20,Number(entrada.quantidade)||1));
    for(let i=0;i<quantidade;i++){
      const nome=nomeLivreCombate(quantidade>1?criatura.nome+' '+(i+1):criatura.nome,novas);
      novas.push(participanteDeCriatura(criatura,nome,proximaOrdemCombate()+novas.length));
    }
  }
  if(!novas.length){mensagem($('aviso-mesa'),'As criaturas deste encontro não foram encontradas no Bestiário.','aviso');return;}
  if(combateMestre.participantes.length+novas.length>30){mensagem($('aviso-mesa'),'O combate aceita até 30 participantes. Remova alguém antes de adicionar este encontro.','aviso');return;}
  combateMestre.participantes.push(...novas);salvarCombateMestre();
  mensagem($('aviso-mesa'),novas.length+' criatura(s) adicionada(s) à ordem de combate. Informe a Iniciativa de cada uma.','info');
  if(typeof abrirSecaoPainel==='function')abrirSecaoPainel('combate');
}
if(typeof window!=='undefined')window.prepararEncontroNoCombate=prepararEncontroNoCombate;

function adicionarCriaturaCombate(){
  const criatura=(window.BESTIARIO_AB||[]).find(x=>x.id===$('combate-criatura-catalogo')?.value);
  if(!criatura){mensagem($('combate-msg'),'Escolha uma criatura do Bestiário.','erro');return;}
  if(combateMestre.participantes.length>=30){mensagem($('combate-msg'),'O combate aceita até 30 participantes.','aviso');return;}
  combateMestre.participantes.push(participanteDeCriatura(criatura,nomeLivreCombate(criatura.nome),proximaOrdemCombate()));
  $('combate-criatura-catalogo').value='';salvarCombateMestre();
}
function adicionarPersonagemCombate(){
  const ficha=(resumoFichasMestre||[]).find(f=>String(f.id)===$('combate-personagem-catalogo')?.value);
  if(!ficha){mensagem($('combate-msg'),'Escolha um personagem da Mesa.','erro');return;}
  adicionarFichaAtivaAoCombate(ficha);
}
function adicionarFichaAtivaAoCombate(ficha){
  if(!combateMestre||!ficha){mensagem($('aviso-mesa'),'O combate ainda não está carregado. Tente novamente em instantes.','aviso');return;}
  const nome=String(ficha.personagem||'').trim();
  const agi=Number(ficha.iniciativa);
  if(!nome||!Number.isInteger(agi)||agi<-10||agi>30){mensagem($('combate-msg'),'Não foi possível obter nome e AGI válidos desta Ficha Ativa.','erro');return;}
  if(combateMestre.participantes.length>=30){mensagem($('combate-msg'),'O combate aceita até 30 participantes.','aviso');return;}
  if(combateMestre.participantes.some(p=>p.nome.toLocaleLowerCase('pt-BR')===nome.toLocaleLowerCase('pt-BR'))){mensagem($('combate-msg'),'Este personagem já está na ordem de combate.','aviso');return;}
  combateMestre.participantes.push({id:novoIdCombate(),nome,tipo:'personagem',agi,bonusIniciativa:agi,fichaId:String(ficha.id),
    d20:0,iniciativa:0,iniciativaDefinida:false,entradaTardia:Boolean(combateMestre.combateAtivo),ordem:proximaOrdemCombate()});
  salvarCombateMestre();
}
// Só criaturas rolam (e só no modo Automático): o Mestre nunca rola pelos Jogadores.
function rolarIniciativaCriatura(id){
  const p=combateMestre.participantes.find(x=>x.id===id);
  if(!p||p.tipo!=='criatura')return;
  p.d20=Math.floor(Math.random()*20)+1;p.iniciativa=p.d20+p.bonusIniciativa;p.iniciativaDefinida=true;
  salvarCombateMestre();
}
function definirIniciativaCombate(id,valor){
  const p=combateMestre.participantes.find(x=>x.id===id);
  if(!p)return;
  if(String(valor).trim()===''){p.iniciativa=0;p.d20=0;p.iniciativaDefinida=false;salvarCombateMestre();return;}
  const n=Number(valor);
  if(!Number.isInteger(n)||n<-50||n>99){desenharCombateMestre();return;}
  p.iniciativa=n;p.d20=0;p.iniciativaDefinida=true;salvarCombateMestre();
}
function ordenarIniciativaPeloBotao(){
  if(!combateMestre.participantes.length)return;
  ordenarCombateMestre();salvarCombateMestre();
}
function empateIniciativaMestre(){
  const a=combateMestre.participantes.filter(iniciativaDefinida);
  return a.some((p,i)=>a.some((q,j)=>j>i&&q.iniciativa===p.iniciativa&&q.agi===p.agi));
}
function descreverFimCondicao(p,c){return 'A condição '+c.nome+' de '+p.nome+' terminou.';}
/* v0.22: o cartão de quem acaba de agir recolhe e o de quem age agora expande; os demais ficam como estavam. */
let turnoJaAcompanhado=null;
function acompanharTurnoNosCartoes(anteriorId,novoId){
  if(anteriorId!==null&&anteriorId!==undefined&&anteriorId!==novoId)estadoExpansaoCartoesMestre.set('combate:'+String(anteriorId),false);
  if(novoId!==null&&novoId!==undefined)estadoExpansaoCartoesMestre.set('combate:'+String(novoId),true);
}
function avancarTurnoCombate(){
  const lista=combateMestre.participantes;if(!lista.length)return;
  if(!combateMestre.combateAtivo){
    if(lista.some(p=>!iniciativaDefinida(p))){mensagem($('combate-msg'),'Informe a Iniciativa de todos os participantes antes de começar.','aviso');return;}
    ordenarCombateMestre();combateMestre.combateAtivo=true;combateMestre.rodada=1;combateMestre.turnoAtual=lista[0].id;
    acompanharTurnoNosCartoes(null,combateMestre.turnoAtual);
    salvarCombateMestre();return;
  }
  const i=lista.findIndex(p=>p.id===combateMestre.turnoAtual);
  const turnoAnterior=combateMestre.turnoAtual;
  const avisos=[];
  // Ao fim do turno de quem agiu, a Duração das condições dele diminui; ao chegar a 0, a condição termina.
  if(i>=0){
    const quem=lista[i];
    quem.condicoes=(quem.condicoes||[]).filter(c=>{
      if(!(c.rodadas>0))return true;
      c.rodadas--;c.duracao=c.rodadas>0?c.rodadas+' rodada(s) restante(s)':'termina agora';
      if(c.rodadas===0){avisos.push(descreverFimCondicao(quem,c));return false;}
      return true;
    });
  }
  if(i<0||i===lista.length-1){
    for(const p of lista){
      if(p.perseguidor&&p.fase==='perseguicao'&&p.aguardandoRetorno&&
        Number.isInteger(p.rodadasAtordoado)&&p.rodadaInicioAtordoado<combateMestre.rodada){
        p.rodadasAtordoado=Math.max(0,p.rodadasAtordoado-1);
      }
    }
    combateMestre.rodada++;combateMestre.turnoAtual=lista[0].id;
  } else combateMestre.turnoAtual=lista[i+1].id;
  acompanharTurnoNosCartoes(turnoAnterior,combateMestre.turnoAtual);
  const atual=lista.find(p=>p.id===combateMestre.turnoAtual);
  if(atual?.perseguidor&&atual.fase==='perseguicao'&&atual.aguardandoRetorno&&atual.rodadasAtordoado===0){
    atual.pvAtual=atual.pvPerseguicaoMaximo;atual.pvMaximo=atual.pvPerseguicaoMaximo;
    atual.aguardandoRetorno=false;atual.rodadaInicioAtordoado=null;
  }
  salvarCombateMestre();
  if(avisos.length)mensagem($('combate-msg'),avisos.join(' '),'info');
}

function removerParticipanteCombate(id){
  const i=combateMestre.participantes.findIndex(p=>p.id===id);if(i<0)return;
  const eraAtual=combateMestre.turnoAtual===id;combateMestre.participantes.splice(i,1);
  if(eraAtual){combateMestre.turnoAtual=combateMestre.participantes[Math.min(i,combateMestre.participantes.length-1)]?.id||null;if(combateMestre.combateAtivo)acompanharTurnoNosCartoes(id,combateMestre.turnoAtual);}
  salvarCombateMestre();
}
function novoCombateMestre(){
  if(!confirm('Iniciar novo combate? A ordem e a rodada atuais serão reiniciadas.'))return;
  combateMestre={mesaId:estado.mesaId,versao:Number(combateMestre.versao)||0,ordemManual:true,combateAtivo:false,rodada:1,turnoAtual:null,participantes:[]};salvarCombateMestre();
}
// Rascunho dos campos de condição por participante: a lista é redesenhada com frequência (SSE e consulta a cada 4 s).
const rascunhosCondicao=new Map();
function rascunhoCondicao(id){if(!rascunhosCondicao.has(id))rascunhosCondicao.set(id,{sel:'',manual:'',rod:0,obs:''});return rascunhosCondicao.get(id);}
function adicionarCondicaoCombate(id){
  const p=combateMestre.participantes.find(x=>x.id===id);if(!p)return;
  const r=rascunhoCondicao(id);
  const nome=r.sel==='__manual__'?r.manual.trim():r.sel;
  if(!nome){mensagem($('aviso-mesa'),'Selecione uma condição ou informe o nome personalizado.','erro');return;}
  const rodadas=Math.max(0,Math.min(99,Number(r.rod)||0));
  const observacao=r.obs.trim();
  p.condicoes=p.condicoes||[];
  if(p.condicoes.some(x=>x.nome.toLocaleLowerCase('pt-BR')===nome.toLocaleLowerCase('pt-BR'))){
    mensagem($('aviso-mesa'),'Os efeitos mecânicos da mesma condição não se acumulam; esta nova instância terá sua duração acompanhada separadamente.','aviso');
  }
  const itemOficial=CONDICOES_OFICIAIS_AB.find(x=>x.nome===nome);
  const tipo=itemOficial?.tipo==='progressao'?'progressao':'condicao';
  p.condicoes.push({id:novoIdCombate(),tipo,nome,rodadas,duracao:rodadas>0?rodadas+' rodada(s)':'',observacao,notificacao:{id:novoIdCombate(),estado:'pendente',criadaEm:new Date().toISOString()}});
  rascunhosCondicao.delete(id);
  salvarCombateMestre();
}
function ajustarProximidadePerseguidor(id,delta){
  const p=combateMestre?.participantes.find(x=>x.id===id);
  if(!p?.perseguidor||p.fase!=='perseguicao')return;
  const atual=Number.isInteger(p.proximidadePerseguidor)?p.proximidadePerseguidor:5;
  p.proximidadePerseguidor=Math.max(0,Math.min(10,atual+delta));
  salvarCombateMestre();
}
function removerCondicaoCombate(id,condicaoId){
  const p=combateMestre.participantes.find(x=>x.id===id);if(!p)return;
  p.condicoes=(p.condicoes||[]).filter(x=>x.id!==condicaoId);salvarCombateMestre();
}
function desenharCombateMestre(){
  const raiz=$('bloco-combate-mestre');if(!raiz||!combateMestre)return;
  const lista=$('combate-lista');lista.replaceChildren();
  // O turno também pode mudar por outro aparelho (consulta a cada 4 s): os cartões acompanham em qualquer caso.
  const turnoDoCombate=combateMestre.combateAtivo?combateMestre.turnoAtual:null;
  if(turnoDoCombate!==turnoJaAcompanhado){acompanharTurnoNosCartoes(turnoJaAcompanhado,turnoDoCombate);turnoJaAcompanhado=turnoDoCombate;}
  for(const p of combateMestre.participantes){
    const li=document.createElement('li');li.className='combate-participante '+(p.tipo==='personagem'?'personagem':'criatura')+(p.id===combateMestre.turnoAtual?' turno-atual':'')+(p.entradaTardia?' entrada-tardia':'');
    const fichaDoPersonagem=p.tipo==='personagem'&&p.fichaId?(resumoFichasMestre||[]).find(f=>String(f.id)===String(p.fichaId)):null;
    const criaturaDoCatalogo=p.tipo==='criatura'?(window.BESTIARIO_AB||[]).find(c=>String(c.id)===String(p.criaturaId)):null;
    const categoriaAmeaca=criaturaDoCatalogo?.categoria??p.categoria;
    const pontosAmeaca=criaturaDoCatalogo?.pontos??p.pontos;
    const resumoCabecalho=p.tipo==='personagem'&&fichaDoPersonagem?[
      ['PV',fichaDoPersonagem.pv?.atual+'/'+fichaDoPersonagem.pv?.maximo],['SA',fichaDoPersonagem.sa?.atual+'/'+fichaDoPersonagem.sa?.maximo],['BI',fichaDoPersonagem.bi?.atual+'/'+fichaDoPersonagem.bi?.maximo]
    ]:[
      ...(p.tipo==='criatura'?[['Ameaça',String(categoriaAmeaca||'—')+(pontosAmeaca!==undefined&&pontosAmeaca!==null?' ('+pontosAmeaca+')':'')]]:[]),
      ['PV',p.pvAtual!==undefined&&p.pvAtual!==null?p.pvAtual+'/'+p.pvMaximo:undefined],['Defesa',p.defesa],['Iniciativa',iniciativaDefinida(p)?p.iniciativa:'—']
    ].filter(x=>x[1]!==undefined);
    const {card:cartao,corpo:conteudoCard}=criarCartaoMestreExpansivel({
      nome:p.nome,subtitulo:(p.tipo==='criatura'?'Criatura':'Personagem'+(fichaDoPersonagem?' · '+fichaDoPersonagem.jogador:'')+rotuloMorteMestre(fichaDoPersonagem))+(p.entradaTardia?' · entrou após o início':''),
      classe:'combate-card-compartilhado '+(p.id===combateMestre.turnoAtual?'turno-atual':'') ,
      aberto:Boolean(combateMestre.combateAtivo&&p.id===combateMestre.turnoAtual),resumo:resumoCabecalho,chaveEstado:'combate:'+String(p.id),
      retrato:p.tipo==='personagem'&&fichaDoPersonagem?{fichaId:fichaDoPersonagem.id,versao:fichaDoPersonagem.retrato}:null
    });
    const identidade=document.createElement('div');identidade.className='combate-identidade';
    const nome=document.createElement('strong');nome.textContent=p.nome;
    const tipo=document.createElement('span');tipo.className='dica';tipo.textContent=p.tipo==='criatura'?'Criatura':'Personagem';
    identidade.append(nome,tipo);
    const total=document.createElement('input');total.type='number';total.inputMode='numeric';total.min='-50';total.max='99';total.step='1';
    total.value=iniciativaDefinida(p)?String(p.iniciativa):'';total.placeholder='Init.';total.className='combate-iniciativa';
    total.setAttribute('aria-label','Total de Iniciativa de '+p.nome);total.addEventListener('change',()=>definirIniciativaCombate(p.id,total.value));
    const remover=document.createElement('button');remover.type='button';remover.className='botao pequeno perigo';remover.textContent='Remover';remover.addEventListener('click',()=>removerParticipanteCombate(p.id));
    conteudoCard.append(identidade,total);
    // Só criaturas têm "Rolar iniciativa", e só no modo Automático (mesmos critérios da Ficha).
    if(p.tipo==='criatura'&&modoAuto()){
      const rolar=document.createElement('button');rolar.type='button';rolar.className='botao pequeno primario';rolar.textContent='Rolar';
      rolar.title='Rolar 1d20 + Iniciativa da criatura ('+p.bonusIniciativa+')';rolar.setAttribute('aria-label','Rolar iniciativa de '+p.nome);
      rolar.addEventListener('click',()=>rolarIniciativaCriatura(p.id));conteudoCard.append(rolar);
    }
    conteudoCard.append(remover);
    if(p.tipo==='personagem'&&p.fichaId){
      const fichaVinculada=(resumoFichasMestre||[]).find(f=>String(f.id)===String(p.fichaId));
      if(fichaVinculada){
        const recursosFicha=document.createElement('div');recursosFicha.className='combate-ficha-personagem';
        preencherResumoOperacionalFicha(recursosFicha,fichaVinculada);
        conteudoCard.append(recursosFicha);
      }
    }
    if(p.tipo==='criatura'&&p.pvMaximo!==undefined){
      conteudoCard.append(crControlePv(p)); // − PV + (criatura-ui.js)
      if(p.perseguidor&&p.fase==='perseguicao'){
        if(p.aguardandoRetorno){
          const atordoado=document.createElement('p');atordoado.className='mensagem aviso';
          atordoado.textContent=p.rodadasAtordoado>0?'Atordoado pela regra de Perseguição · '+p.rodadasAtordoado+' rodada(s) restante(s). Não recebe Dano nesse período.':'Atordoado · aguardando seu próximo turno para recuperar todos os PV de Perseguição.';
          conteudoCard.append(atordoado);
        }
        const regra=document.createElement('p');regra.className='dica';regra.textContent='Durante a perseguição: não pode sofrer Morte Instantânea normalmente nem fica Vulnerável. Efeito direto de Morte Instantânea reduz PV de Perseguição a 0.';
        conteudoCard.append(regra);
        const distancia=document.createElement('section');distancia.className='regua-perseguidor';
        const tituloDistancia=document.createElement('strong');tituloDistancia.textContent='Proximidade do perseguidor';
        const valorDistancia=Number.isInteger(p.proximidadePerseguidor)?p.proximidadePerseguidor:5;
        const legenda=document.createElement('div');legenda.className='regua-legenda';
        const perto=document.createElement('span');perto.textContent='ALCANÇANDO';
        const longe=document.createElement('span');longe.textContent='DISTANTE';legenda.append(perto,longe);
        const trilho=document.createElement('div');trilho.className='regua-trilho';trilho.setAttribute('role','meter');trilho.setAttribute('aria-label','Distância relativa do perseguidor');trilho.setAttribute('aria-valuemin','0');trilho.setAttribute('aria-valuemax','10');trilho.setAttribute('aria-valuenow',String(valorDistancia));
        const intensidade=(10-valorDistancia)/10,corInicial=[245,245,245],corFinal=[200,16,46];
        const rgb=corInicial.map((c,i)=>Math.round(c+(corFinal[i]-c)*intensidade));
        trilho.style.backgroundColor='rgb('+rgb.join(',')+')';trilho.style.color=intensidade>=0.48?'#fff':'#202020';
        const valorNaRegua=document.createElement('strong');valorNaRegua.className='regua-valor';valorNaRegua.textContent=valorDistancia+' / 10';trilho.append(valorNaRegua);
        const estadoDistancia=document.createElement('p');estadoDistancia.className='regua-estado';estadoDistancia.textContent=valorDistancia===0?'O perseguidor alcançou o grupo':valorDistancia<=2?'Perigo iminente':valorDistancia<=4?'Está muito próximo':valorDistancia<=7?'A perseguição continua':'O grupo abriu distância';
        const controles=document.createElement('div');controles.className='regua-controles';
        const aproximar=document.createElement('button');aproximar.type='button';aproximar.className='botao pequeno perigo';aproximar.textContent='− Aproximar';aproximar.disabled=valorDistancia===0;aproximar.addEventListener('click',()=>ajustarProximidadePerseguidor(p.id,-1));
        const afastar=document.createElement('button');afastar.type='button';afastar.className='botao pequeno';afastar.textContent='+ Afastar';afastar.disabled=valorDistancia===10;afastar.addEventListener('click',()=>ajustarProximidadePerseguidor(p.id,1));
        controles.append(aproximar,afastar);distancia.append(tituloDistancia,legenda,trilho,estadoDistancia,controles);conteudoCard.append(distancia);
        const avancar=document.createElement('button');avancar.type='button';avancar.className='botao pequeno';avancar.textContent='Declarar Forma de Combate';
        avancar.disabled=!Number.isInteger(p.pvCombateMaximo)||p.pvCombateMaximo<1;
        avancar.addEventListener('click',()=>{if(!confirm('Encerrar a Fase de Perseguição e iniciar a Forma de Combate com '+p.pvCombateMaximo+' PV?'))return;p.fase='combate';p.pvAtual=p.pvCombateMaximo;p.pvMaximo=p.pvCombateMaximo;p.rodadasAtordoado=0;p.aguardandoRetorno=false;p.rodadaInicioAtordoado=null;salvarCombateMestre();});
        conteudoCard.append(avancar);
      }
    }
    if(p.tipo==='criatura'){const mini=typeof miniFichaCriatura==='function'?miniFichaCriatura(p):null;if(mini)conteudoCard.append(mini);}
    const condicoes=document.createElement('div');condicoes.className='combate-condicoes';
    for(const condicao of (p.condicoes||[])){
      const tag=document.createElement('div');tag.className='condicao-combate';
      const texto=document.createElement('span');texto.textContent=(condicao.tipo==='progressao'?'Progressão · ':'')+condicao.nome+' · '+(condicao.rodadas>0?condicao.rodadas+' rodada(s)':'sem duração definida')+(condicao.observacao?' · '+condicao.observacao:'')+(p.tipo==='personagem'&&p.fichaId?' · ativo na Ficha (sai quando você remover)':'');
      const editar=document.createElement('button');editar.type='button';editar.className='botao pequeno';editar.textContent='Editar';editar.setAttribute('aria-label','Editar observação de '+condicao.nome);
      const excluir=document.createElement('button');excluir.type='button';excluir.className='botao pequeno';excluir.textContent='×';excluir.setAttribute('aria-label','Remover condição '+condicao.nome);
      // A Duração fica fixa depois de aplicada; só a observação pode mudar.
      const editorEdicao=document.createElement('div');editorEdicao.className='condicao-edicao';editorEdicao.hidden=true;
      const observacaoEdicao=document.createElement('textarea');observacaoEdicao.rows=2;observacaoEdicao.maxLength=300;observacaoEdicao.value=condicao.observacao||'';observacaoEdicao.setAttribute('aria-label','Observação de '+condicao.nome);
      const salvarEdicao=document.createElement('button');salvarEdicao.type='button';salvarEdicao.className='botao pequeno primario';salvarEdicao.textContent='Salvar';
      const cancelarEdicao=document.createElement('button');cancelarEdicao.type='button';cancelarEdicao.className='botao pequeno';cancelarEdicao.textContent='Cancelar';
      editar.addEventListener('click',()=>{editorEdicao.hidden=!editorEdicao.hidden;if(!editorEdicao.hidden)observacaoEdicao.focus();});
      salvarEdicao.addEventListener('click',()=>{condicao.observacao=observacaoEdicao.value.trim();salvarCombateMestre();});
      cancelarEdicao.addEventListener('click',()=>{editorEdicao.hidden=true;});
      excluir.addEventListener('click',()=>removerCondicaoCombate(p.id,condicao.id));
      editorEdicao.append(observacaoEdicao,salvarEdicao,cancelarEdicao);
      tag.append(texto,editar,excluir,editorEdicao);condicoes.append(tag);
    }
    const rasc=rascunhoCondicao(p.id);
    const seletor=document.createElement('select');seletor.id='condicao-selecao-'+p.id;seletor.className='condicao-seletor';seletor.setAttribute('aria-label','Selecionar condição para '+p.nome);
    const instrucao=document.createElement('option');instrucao.value='';instrucao.textContent='Condição…';seletor.append(instrucao);
    for(const item of CONDICOES_OFICIAIS_AB){const opcao=document.createElement('option');opcao.value=item.nome;opcao.textContent=item.nome;seletor.append(opcao);}
    const manual=document.createElement('option');manual.value='__manual__';manual.textContent='Outra condição (inserir manualmente)';seletor.append(manual);
    seletor.value=rasc.sel;
    const passo=document.createElement('div');passo.className='passo-duracao';passo.setAttribute('role','group');passo.setAttribute('aria-label','Duração em rodadas');
    const menos=document.createElement('button');menos.type='button';menos.className='botao pequeno';menos.textContent='−';menos.setAttribute('aria-label','Diminuir duração');
    const mais=document.createElement('button');mais.type='button';mais.className='botao pequeno';mais.textContent='+';mais.setAttribute('aria-label','Aumentar duração');
    const valorDuracao=document.createElement('output');valorDuracao.id='condicao-duracao-'+p.id;valorDuracao.textContent=String(rasc.rod);valorDuracao.title='Duração em rodadas (0 = sem duração definida)';
    const rotuloPasso=document.createElement('span');rotuloPasso.className='dica';rotuloPasso.textContent='Duração';
    menos.addEventListener('click',()=>{rasc.rod=Math.max(0,rasc.rod-1);valorDuracao.textContent=String(rasc.rod);});
    mais.addEventListener('click',()=>{rasc.rod=Math.min(99,rasc.rod+1);valorDuracao.textContent=String(rasc.rod);});
    passo.append(rotuloPasso,menos,valorDuracao,mais);
    const referencia=document.createElement('div');referencia.className='condicao-referencia dica';referencia.setAttribute('aria-live','polite');
    const detRef=document.createElement('details');detRef.className='condicao-ref';const resumoRef=document.createElement('summary');resumoRef.textContent='Efeito no livro';detRef.append(resumoRef,referencia);
    const manualInput=document.createElement('input');manualInput.id='condicao-manual-'+p.id;manualInput.type='text';manualInput.maxLength=60;manualInput.placeholder='Nome da condição personalizada';manualInput.setAttribute('aria-label','Nome da condição personalizada');manualInput.value=rasc.manual;
    manualInput.addEventListener('input',()=>{rasc.manual=manualInput.value;});
    const observacao=document.createElement('textarea');observacao.id='condicao-observacao-'+p.id;observacao.rows=2;observacao.maxLength=300;observacao.placeholder='Observação (opcional)';observacao.setAttribute('aria-label','Observação da condição');observacao.value=rasc.obs;
    observacao.addEventListener('input',()=>{rasc.obs=observacao.value;});
    function atualizarReferencia(){
      const item=CONDICOES_OFICIAIS_AB.find(x=>x.nome===seletor.value);referencia.replaceChildren();
      if(item){const efeito=document.createElement('p');efeito.textContent='Efeito: '+item.efeito;const dur=document.createElement('p');dur.textContent='Duração/remoção no livro: '+item.duracao;const pagina=document.createElement('p');pagina.className='condicao-pagina';pagina.textContent=referenciaPaginaCondicao(item);referencia.append(efeito,dur,pagina);}
      else if(seletor.value==='__manual__')referencia.textContent='Condição personalizada: registre o efeito e o término nas observações.';
      manualInput.hidden=seletor.value!=='__manual__';
      detRef.hidden=!item&&seletor.value!=='__manual__';
    }
    seletor.addEventListener('change',()=>{rasc.sel=seletor.value;atualizarReferencia();});
    atualizarReferencia();
    const adicionar=document.createElement('button');adicionar.type='button';adicionar.className='botao pequeno';adicionar.textContent='Aplicar condição';adicionar.addEventListener('click',()=>adicionarCondicaoCombate(p.id));
    // Layout compacto (v0.18): menu, Duração e Aplicar na coluna da esquerda; Observação na da direita, na mesma altura.
    const grade=document.createElement('div');grade.className='cond-grade';
    const esq=document.createElement('div');esq.className='cond-esq';esq.append(seletor,passo,adicionar);
    const dir=document.createElement('div');dir.className='cond-dir';dir.append(observacao);
    grade.append(esq,dir);
    condicoes.append(grade,manualInput,detRef);conteudoCard.append(condicoes);li.append(cartao);lista.append(li);
  }
  $('combate-rodada').textContent=String(combateMestre.rodada);
  $('combate-status').textContent=combateMestre.combateAtivo?'Combate em andamento':'Preparação';
  $('combate-avancar').disabled=!combateMestre.participantes.length;
  $('combate-avancar').textContent=combateMestre.combateAtivo?'Próximo turno':'Iniciar combate';
  $('combate-ordenar').disabled=combateMestre.participantes.length<2;
  preencherSeletorPersonagensCombate();preencherSeletorCriaturasCombate();
  const conflito=$('combate-conflito');if(conflito)conflito.hidden=!conflitoCombate;
  const haEmpate=empateIniciativaMestre();
  $('combate-empate').hidden=!haEmpate;
  $('combate-vazio').hidden=combateMestre.participantes.length>0;
  raiz.hidden=false;
}
function montarPainelCombateMestre(){
  const raiz=$('conteudo-mesa');
  if(!$('bloco-combate-mestre')&&estado.mesaAtual?.papel==='mestre'){
    const card=document.createElement('section');card.className='cartao painel-combate';card.id='bloco-combate-mestre';
    const h=document.createElement('h2');h.textContent='Combate e iniciativa';
    const resumo=document.createElement('div');resumo.className='combate-resumo';
    const status=document.createElement('strong');status.id='combate-status';status.textContent='Preparação';
    const rodada=document.createElement('span');rodada.className='combate-rodada';rodada.append('Rodada ');
    const numero=document.createElement('strong');numero.id='combate-rodada';numero.textContent='1';rodada.append(numero);resumo.append(status,rodada);
    const conflito=document.createElement('div');conflito.id='combate-conflito';conflito.className='mensagem aviso';conflito.hidden=true;
    const conflitoTexto=document.createElement('p');conflitoTexto.textContent='Este combate foi alterado em outra aba ou aparelho. Suas alterações locais foram preservadas, mas não foram gravadas. Não continue editando até decidir como recuperar os dados.';
    const recarregar=document.createElement('button');recarregar.type='button';recarregar.className='botao pequeno';recarregar.textContent='Descartar alterações locais e carregar versão do servidor';
    recarregar.addEventListener('click',()=>{if(confirm('Isso substituirá os dados locais deste combate pela versão salva no servidor. Deseja continuar?'))carregarCombateMestre(false,true);});
    conflito.append(conflitoTexto,recarregar);
    const ajuda=document.createElement('p');ajuda.className='dica';ajuda.textContent='Personagens: o Jogador rola 1d20 + AGI e informa o total. Criaturas: 1d20 + Iniciativa da ficha (o botão Rolar aparece no modo Automático). Empates: AGI, depois resultado natural; persistindo, role novamente.';
    const empate=document.createElement('p');empate.id='combate-empate';empate.className='mensagem aviso';empate.hidden=true;empate.textContent='Empate persistente: os participantes empatados devem rolar novamente.';
    const form=document.createElement('div');form.id='combate-form';form.className='combate-form';
    function coluna(rotulo,seletor,idSeletor,rotuloBotao,fn){
      const col=document.createElement('div');col.className='combate-coluna';
      const l=document.createElement('label');l.textContent=rotulo;l.htmlFor=idSeletor;seletor.id=idSeletor;
      const b=document.createElement('button');b.type='button';b.className='botao primario';b.textContent=rotuloBotao;b.addEventListener('click',fn);
      col.append(l,seletor,b);return col;
    }
    form.append(coluna('Criatura do Bestiário',document.createElement('select'),'combate-criatura-catalogo','Adicionar',adicionarCriaturaCombate),
      coluna('Personagem da Mesa',document.createElement('select'),'combate-personagem-catalogo','Adicionar',adicionarPersonagemCombate));
    const msg=document.createElement('p');msg.id='combate-msg';msg.className='mensagem';msg.hidden=true;
    const acoes=document.createElement('div');acoes.className='linha combate-acoes';
    function acao(texto,classe,fn,id){const b=document.createElement('button');b.type='button';b.className='botao '+classe;b.textContent=texto;if(id)b.id=id;b.addEventListener('click',fn);return b;}
    acoes.append(acao('Ordenar','',ordenarIniciativaPeloBotao,'combate-ordenar'),acao('Próximo turno','primario',avancarTurnoCombate,'combate-avancar'),acao('Novo combate','',novoCombateMestre));
    const vazio=document.createElement('p');vazio.id='combate-vazio';vazio.className='dica';vazio.textContent='Adicione personagens e criaturas para preparar a ordem de iniciativa.';
    const ul=document.createElement('ol');ul.id='combate-lista';ul.className='lista combate-lista';
    card.append(h,resumo,conflito,ajuda,empate,form,msg,vazio,ul,acoes);raiz.append(card);
    // Só agora os menus estão na página: antes disso o preenchimento não achava o elemento (menu do Bestiário ficava vazio).
    preencherSeletorCriaturasCombate();preencherSeletorPersonagensCombate();
  }
  if(combateMestre)desenharCombateMestre();
}
globalThis.renderizarMesa=function(){const ativo=document.activeElement,raiz=$('conteudo-mesa');if(ativo&&raiz&&raiz.contains(ativo)&&['INPUT','TEXTAREA','SELECT'].includes(ativo.tagName)){estado.redesenharMesa=true;return;}renderizarMesaBase();if(estado.tela==='mesa'&&estado.mesaAtual?.papel==='mestre'){if(typeof organizarPainelMestre==='function')organizarPainelMestre();montarResumoFichasMestre();montarPainelCombateMestre();}}
const fontesEventosFicha = new WeakSet();
function observarEventosFicha() {
  const fonte = estado.fonte;
  if (!fonte || fontesEventosFicha.has(fonte) || typeof fonte.addEventListener !== 'function') return;
  fontesEventosFicha.add(fonte);
  fonte.addEventListener('ficha', evento => {
    let dados; try { dados = JSON.parse(evento.data); } catch { return; }
    const mesaEvento = dados.mesaId || dados.id; // O servidor de Fichas da main emite { mesaId, fichaId }.
    if (mesaEvento === estado.mesaId && estado.tela === 'mesa' && estado.mesaAtual?.papel === 'mestre') carregarResumoFichasMestre();
  });
}
let mesaCombateCarregada=null;
globalThis.carregarMesaAtual=async function(){const id=estado.mesaId;if(id!==mesaCombateCarregada){combateMestre=null;conflitoCombate=false;resumoFichasMestre=[];mesaCombateCarregada=id;}await carregarMesaAtualBase();observarEventosFicha();if(estado.tela==='mesa'&&estado.mesaAtual?.papel==='mestre'){await carregarCombateMestre(true);await carregarResumoFichasMestre();}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&estado.tela==='mesa'&&estado.mesaAtual?.papel==='mestre')carregarCombateMestre(true);carregarResumoFichasMestre();});
setInterval(()=>{if(!document.hidden&&estado.tela==='mesa'&&estado.mesaAtual?.papel==='mestre'&&!salvandoCombate&&!painelMestreEmEdicao())carregarCombateMestre(true);carregarResumoFichasMestre();},4000);
 
// Resumo operacional das Fichas: a API entrega somente a projeção autorizada,
// nunca o conteúdo completo que permanece privado do Jogador.
let resumoFichasMestre = [];
let carregandoResumoFichasMestre = false;
async function carregarResumoFichasMestre() {
  if (!estado.mesaId || estado.modo !== 'local' || estado.mesaAtual?.papel !== 'mestre' || carregandoResumoFichasMestre) return;
  carregandoResumoFichasMestre = true;
  try {
    const r = await buscar(estado.base + '/api/painel-mestre/' + encodeURIComponent(estado.mesaId) + '/fichas', {
      headers: { Authorization: 'Bearer ' + estado.token },
    });
    resumoFichasMestre = Array.isArray(r.fichas) ? r.fichas : [];
    montarResumoFichasMestre();
    if (combateMestre && !painelMestreEmEdicao()) desenharCombateMestre();
  } catch {
    // Compatibilidade durante a integração entre branches: a rota só existe
    // quando o servidor recebe também os módulos de Ficha da main.
  } finally {
    carregandoResumoFichasMestre = false;
  }
}
// Barra persistente "Personagens da Mesa": só nomes (personagem e jogador), 2 linhas, rolagem lateral.
// O resumo operacional (somente leitura) abre ao tocar no nome do personagem.
let personagemAbertoMestre = null;
function definirModoPainel(modo) {
  modoRolagem = modo;
  try { localStorage.setItem('ab-modo-rolagem', modoRolagem); } catch {}
  montarResumoFichasMestre();
  if (combateMestre) desenharCombateMestre();
  const sortear = $('encontro-sortear'); if (sortear) sortear.hidden = !modoAuto();
}

/* Marca curta de Morte no cabeçalho do cartão (o texto completo e o botão Reverter ficam no corpo). */
function rotuloMorteMestre(ficha) {
  if (!ficha || !ficha.morte) return '';
  return ' · ' + (ficha.morte.definitiva ? '† Morte definitiva' : ficha.morte.total > 1 ? '† Morte ×' + ficha.morte.total : '† Morte');
}
/* Cartão operacional compartilhado: usado na página Fichas e em Combate. */
const estadoExpansaoCartoesMestre = new Map();
function criarCartaoMestreExpansivel({nome,subtitulo='',classe='',aberto=false,resumo=[],chaveEstado='',retrato=null}) {
  const card=document.createElement('details');
  card.className='ficha-mestre-card '+classe;
  const chave=String(chaveEstado||'');
  if(chave && estadoExpansaoCartoesMestre.has(chave))card.open=estadoExpansaoCartoesMestre.get(chave);
  else {card.open=Boolean(aberto);if(chave)estadoExpansaoCartoesMestre.set(chave,card.open);}
  if(chave)card.addEventListener('toggle',()=>estadoExpansaoCartoesMestre.set(chave,card.open));
  const cabecalho=document.createElement('summary');cabecalho.className='ficha-mestre-cabecalho';
  const identificacao=document.createElement('span');identificacao.className='ficha-mestre-identificacao';
  const titulo=document.createElement('strong');titulo.textContent=nome||'Sem nome';
  identificacao.append(titulo);
  if(subtitulo){const meta=document.createElement('small');meta.textContent=subtitulo;identificacao.append(meta);}
  const recursos=document.createElement('span');recursos.className='ficha-mestre-recursos';
  for(const [rotulo,valor] of resumo){
    const item=document.createElement('span');item.className='ficha-mestre-recurso';
    const label=document.createElement('small');label.textContent=rotulo;
    const val=document.createElement('strong');val.textContent=String(valor??'—');
    item.append(label,val);recursos.append(item);
  }
  const seta=document.createElement('span');seta.className='ficha-mestre-seta';seta.textContent='⌄';
  cabecalho.append(...(retrato&&retrato.versao&&typeof rtMiniatura==='function'?[rtMiniatura(retrato.fichaId,retrato.versao,nome)]:[]),identificacao,recursos,seta);
  const corpo=document.createElement('div');corpo.className='ficha-mestre-corpo';
  card.append(cabecalho,corpo);
  return {card,corpo};
}
function preencherResumoOperacionalFicha(corpo,ficha) {
  const grade=document.createElement('div');grade.className='ficha-mestre-grade';
  const passivos=ficha.periciasPassivas||{};
  const indicadores=[
    ['PV',ficha.pv?.atual+'/'+ficha.pv?.maximo],['SA',ficha.sa?.atual+'/'+ficha.sa?.maximo],
    ['BI',ficha.bi?.atual+'/'+ficha.bi?.maximo],['Defesa',ficha.defesa],
    ['Iniciativa',ficha.iniciativa],['Percepção',passivos.percepcao],
    ['Fortitude',passivos.fortitude],['Reflexos',passivos.reflexos],['Vontade',passivos.vontade]
  ];
  for(const [rotulo,valor] of indicadores){
    const item=document.createElement('div');item.className='ficha-mestre-indicador';
    const label=document.createElement('span');label.textContent=rotulo;
    const val=document.createElement('strong');val.textContent=valor===undefined||valor===null?'—':String(valor);
    item.append(label,val);grade.append(item);
  }
  const cond=document.createElement('div');cond.className='ficha-mestre-condicoes';
  const titulo=document.createElement('strong');titulo.textContent='Condições';
  const lista=document.createElement('span');const condicoes=Array.isArray(ficha.condicoes)?ficha.condicoes:[];
  lista.textContent=condicoes.length?condicoes.join(', '):'Nenhuma';
  cond.append(titulo,lista);corpo.append(grade,cond);
  if(ficha.morte){
    const aviso=document.createElement('p');aviso.className='dica';
    aviso.textContent=(ficha.morte.definitiva?'MORTE DEFINITIVA. ':'')
      +(ficha.morte.total>1?ficha.morte.total+' Mortes somadas; reverter recupera tudo de uma vez. ':'')
      +(ficha.morte.nivel1?'Morte registrada: −2 em Testes de Atributo, Perícia e Ataque até subir de Nível.':'Morte registrada: a personagem perdeu 1 Nível.');
    const bt=document.createElement('button');bt.type='button';bt.className='botao pequeno';bt.textContent='Reverter Morte';
    bt.addEventListener('click',async()=>{
      if(!confirm('Reverter a Morte de '+ficha.personagem+'? O Nível e os benefícios perdidos voltam.'))return;
      bt.disabled=true;
      try{await apiFichas('/fichas/'+encodeURIComponent(ficha.id)+'/reverter-morte','POST',{modo:'mestre'});await carregarResumoFichasMestre();}
      catch(e){mensagem($('aviso-mesa'),e.message||'Não foi possível reverter a Morte.','erro');bt.disabled=false;}
    });
    corpo.append(aviso,bt);
  }
}
function montarResumoFichasMestre() {
  const eMestre = estado.mesaAtual?.papel === 'mestre' && estado.tela === 'mesa';
  const paginaFichas = $('conteudo-mesa')?.querySelector(':scope > section.painel-pagina[data-painel="fichas"] .secao-corpo');
  let barra = $('barra-personagens-mestre');
  if (!eMestre || !paginaFichas) { if (!eMestre) barra?.remove(); return; }
  if (!barra) {
    barra = document.createElement('section');
    barra.id = 'barra-personagens-mestre';
    barra.className = 'barra-personagens';
    barra.setAttribute('aria-label', 'Resumo das Fichas Ativas da Mesa');
    const topo = document.createElement('div'); topo.className = 'barra-linha';
    const modo = document.createElement('div'); modo.id = 'modo-painel'; modo.className = 'modo-painel';
    modo.setAttribute('role', 'group'); modo.setAttribute('aria-label', 'Modo de rolagem');
    for (const [id, valor, rotulo, dica] of [
      ['modo-painel-manual', 'manual', 'Manual', 'Manual: você e os Jogadores rolam os dados na mesa; o Painel só registra os valores.'],
      ['modo-painel-auto', 'automatico', 'Auto', 'Auto: o Painel rola os dados das criaturas e do sorteio de encontros.']
    ]) {
      const bt = document.createElement('button'); bt.type = 'button'; bt.id = id; bt.className = 'botao pequeno';
      bt.textContent = rotulo; bt.title = dica; bt.addEventListener('click', () => definirModoPainel(valor)); modo.append(bt);
    }
    const titulo = document.createElement('strong'); titulo.className = 'resumo-fichas-titulo'; titulo.textContent = 'Personagens da Mesa';
    topo.append(titulo, modo);
    const fila = document.createElement('div'); fila.id = 'personagens-fila'; fila.className = 'personagens-fichas-lista';
    barra.append(topo, fila);
    paginaFichas.append(barra);
  } else if (barra.parentElement !== paginaFichas) paginaFichas.append(barra);
  for (const [id, valor] of [['modo-painel-manual', 'manual'], ['modo-painel-auto', 'automatico']]) {
    const bt = $(id); const on = (valor === 'automatico') === modoAuto();
    if (bt) { bt.classList.toggle('ativo', on); bt.setAttribute('aria-pressed', String(on)); }
  }
  const fila = $('personagens-fila');
  if (!fila) return;
  const rolagem = fila.scrollLeft;
  fila.replaceChildren();
  if (!resumoFichasMestre.length) {
    const vazio = document.createElement('p'); vazio.className = 'dica';
    vazio.textContent = 'Nenhuma Ficha Ativa aprovada nesta Mesa ainda.';
    fila.append(vazio); return;
  }
  for(const ficha of resumoFichasMestre){
    const {card,corpo}=criarCartaoMestreExpansivel({
      nome:ficha.personagem,subtitulo:'Jogador: '+ficha.jogador+rotuloMorteMestre(ficha),
      resumo:[['PV',ficha.pv?.atual+'/'+ficha.pv?.maximo],['SA',ficha.sa?.atual+'/'+ficha.sa?.maximo],['BI',ficha.bi?.atual+'/'+ficha.bi?.maximo]],
      chaveEstado:'ficha:'+String(ficha.id),retrato:{fichaId:ficha.id,versao:ficha.retrato}
    });
    preencherResumoOperacionalFicha(corpo,ficha);
    fila.append(card);
  }
  fila.scrollLeft = rolagem;
}
