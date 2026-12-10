# Cards expansíveis — implementação aprovada

**Status: em implementação na branch `jill/painel-mestre-layout`.** A referência visual é o arquivo congelado `Ameaca_Biologica_Painel_Mestre_Prototipo_v02_CONGELADO.html`.

## Regras visuais e funcionais
- Fichas de Personagem: cards expansíveis na seção Fichas, com identificação, Jogador, PV, SA, BI, Defesa, Iniciativa, Percepção, Fortitude, Reflexos, Vontade e Condições.
- Combate: reutilizar a mesma linguagem visual e os mesmos dados comuns; card do turno atual expandido e destacado, demais recolhidos por padrão. Expansão manual não altera iniciativa.
- Personagens: PV/SA/BI e demais dados são somente leitura e vêm exclusivamente da projeção operacional autorizada pelo servidor. Nunca buscar ou expor a Ficha completa.
- Criaturas: card equivalente, com seus dados de ficha, Ataques e Traços; PV permanece editável pelos controles existentes.
- Não alterar cálculos, regras, persistência, ordem de iniciativa, efeitos, duração de condições ou permissões.

## Referência de layout do protótipo
- Cabeçalho fixo com identidade do projeto e ações compactas.
- Hierarquia editorial, títulos e metadados discretos.
- Cards brancos/temáticos com borda, raio moderado e sombra suave.
- Cards expansíveis com resumo útil no cabeçalho e conteúdo organizado no corpo.
- Duas colunas no desktop e uma coluna no celular quando o conteúdo permitir.
- Navegação principal adaptada ao dispositivo, abas horizontais e modais para ações contextuais.
- A aplicação real preserva suas 11 seções e os fluxos reais de dados; não reproduz botões simulados nem dados fictícios do protótipo.

## Integração
O primeiro passo implementa os cards de Fichas. A próxima etapa padroniza o card de Combate e sincroniza a expansão com o turno atual, sem persistir preferência visual como dado de jogo.
