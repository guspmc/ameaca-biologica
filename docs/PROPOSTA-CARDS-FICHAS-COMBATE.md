# Cards expansíveis — implementação aprovada

**Status: implementação visual concluída; aguardando testes humanos na branch `jill/painel-mestre-layout`.** A referência visual é o arquivo congelado `Ameaca_Biologica_Painel_Mestre_Prototipo_v02_CONGELADO.html`.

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
A implementação usa o mesmo construtor de cartão expansível nas páginas Fichas e Combate. Em Combate, somente o participante do turno atual abre automaticamente quando o encontro está ativo; os demais permanecem recolhidos. O controle de PV de Criatura continua dentro do cartão e o resumo de Personagem permanece somente leitura.


## Navegação responsiva
- Desktop: sidebar persistente à esquerda, marca compacta e destinos em lista vertical, como no protótipo.
- Smartphone: mantém a navegação inferior persistente e rolável; a sidebar fica oculta.
- Os dois menus compartilham os mesmos destinos, estado ativo e persistência por Mesa.

- Sidebar desktop organizada nos grupos Mesa, Encontros, Arquivos e Administração, preservando a ordem dos 11 destinos definidos para o Painel.

- Abas horizontais do Painel de conteúdo receberam o tratamento de navegação contextual do protótipo; seus painéis internos e a área de Combate receberam superfícies editoriais consistentes.

- Cabeçalho do Mestre com comportamento persistente no desktop e cartões com acento lateral editorial, mantendo a identidade visual ainda configurável por tema.


## Mapeamento de fidelidade ao protótipo congelado

| Elemento do protótipo | Aplicação real |
|---|---|
| Navegação lateral por áreas | Sidebar desktop em grupos Mesa, Encontros, Arquivos e Administração. |
| Navegação flutuante inferior | Barra inferior persistente no smartphone, com os mesmos destinos e estado ativo da sidebar. |
| Cabeçalho do Terminal | Cabeçalho da Mesa com ações reais, persistente no desktop. |
| Páginas independentes | As 11 seções definidas para o Painel continuam sendo páginas próprias. |
| Cartões com resumo e expansão | Cards compartilhados de Personagens e Criaturas, com conteúdo operacional real. |
| Destaque do turno atual | Card do participante ativo abre e recebe destaque visual durante o combate. |
| Abas horizontais | Abas reais do Painel de Conteúdo recebem tratamento visual contextual. |
| Superfícies editoriais | Bordas, acento lateral, raios, sombras discretas e hierarquia de títulos aplicados aos cartões e painéis. |

## Limites intencionais
- O protótipo contém dados demonstrativos e ações simuladas. Não copiar esses dados nem substituir fluxos reais por simulações.
- Não reorganizar as 11 seções nem mover funcionalidades entre elas sem decisão explícita do dono do projeto.
- Não introduzir dados de Missões, Encontros ou Arquivos que a aplicação real ainda não possua.
- A identidade visual definitiva permanece pendente; cores e temas devem continuar configuráveis.
- A validação visual em navegador, desktop, smartphone, instalação PWA e modo offline será feita em testes humanos somente quando a implementação atingir 100%.


## Critério de conclusão desta etapa
- [x] Navegação original preservada: cabeçalho superior e barra inferior persistentes, sem barra lateral.
- [x] Cards expansíveis compartilhados entre Fichas e Combate.
- [x] Destaque e expansão automática do turno atual.
- [x] Resumo operacional de Personagens sem acesso à Ficha completa.
- [x] PV de Criatura editável e PV de Personagem somente leitura.
- [x] Abas e painéis contextuais com estilo alinhado ao protótipo.
- [x] Documentação atualizada para integração com Claude.
- [x] Testes automatizados do projeto aprovados no CI.
- [ ] Testes humanos em navegador, desktop, smartphone, instalação PWA e modo offline.

A etapa de implementação visual está em 100% para o escopo definido acima. Isso não significa que a validação humana ou a integração com a branch principal estejam concluídas.


## Correção de escopo (10/12/2026)
A navegação lateral foi removida. A adaptação visual deve atuar somente no miolo das páginas; preservar cabeçalho superior, barra inferior e fluxo de navegação já existente. Em Combate, usar rótulos textuais, sem pictogramas decorativos.
