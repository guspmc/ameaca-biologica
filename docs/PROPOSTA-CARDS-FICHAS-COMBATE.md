# Proposta futura — cards expansíveis de Personagens e Combate

**Status: registrada para decisão; não implementar nesta rodada.**

## Objetivo visual
Adotar cards que expandem e recolhem na seção **Fichas de Personagem** do Painel do Mestre, incluindo todas as Fichas Ativas aprovadas da Mesa. O card recolhido apresenta identificação e resumo operacional; expandido revela os demais campos que a projeção autorizada do Mestre já permite mostrar. O Mestre continua sem acesso à Ficha completa do Jogador.

## Comportamento desejado em Combate
- Reutilizar a linguagem visual dos cards da seção Fichas.
- Participantes fora do turno permanecem recolhidos por padrão.
- Ao acionar **Próximo turno**, o card do participante que passa a agir se expande e recebe destaque inequívoco; o card do turno anterior recolhe.
- O Mestre pode expandir/recolher manualmente qualquer participante sem alterar a ordem de iniciativa.
- A apresentação não pode mudar regras, cálculos, duração de condições, iniciativa, PV, SA, BI ou persistência atual do combate.
- Para Personagens, mostrar somente a projeção operacional já autorizada pelo servidor; nunca buscar ou expor campos completos da Ficha.
- Para Criaturas, preservar a mini-ficha e os controles já existentes.

## Cuidados de arquitetura
- Separar o estado visual expandido/recolhido do estado persistido do combate. A preferência de expansão não deve ser gravada como dado de jogo.
- Não acoplar expansão automática ao simples redesenho de tela; ela deve responder à mudança real de `turnoAtual` após a ação **Próximo turno**.
- Considerar o caso de empate, início de combate, novo combate, remoção de participante, entrada tardia, Perseguidor e atualização de dados por outra sessão.
- A seção Fichas deve continuar respeitando a fronteira de privacidade: apenas resumo permitido, inclusive depois da aprovação.
- Avaliar acessibilidade com `aria-expanded`, foco e controles de toque.

## Sequência sugerida
1. Definir quais campos do resumo aprovado podem aparecer no card recolhido e expandido, sem ultrapassar a projeção autorizada.
2. Implementar cards expansíveis em Fichas.
3. Reutilizar o componente visual em Combate.
4. Integrar expansão automática ao participante do turno atual.
5. Criar testes para todas as transições de turno e estados de combate.
6. Testar desktop, smartphone, Offline/Local e sincronização entre sessões.

**Decisão pendente:** a proposta não altera a estrutura funcional atual até autorização explícita do responsável pelo projeto.
