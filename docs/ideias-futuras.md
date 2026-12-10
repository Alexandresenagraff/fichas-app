# Ideias futuras — FICHAS

## Edições e histórico dos pedidos

- Avaliar futuramente como permitir correções sem que alterações em pedidos passem despercebidas pelos outros setores, especialmente depois de a produção ter começado.
- O usuário demonstrou preocupação com responsabilização: uma alteração silenciosa poderia ocultar um erro original e fazer a responsabilidade recair sobre outro setor.
- Discutir um histórico de alterações (o que mudou, valores anteriores e novos, responsável e data/hora), avisos aos setores afetados e eventuais regras para alterações após o início da produção.
- Antes de implementar, combinar com o usuário quais campos podem ser editados, quem pode alterar, como identificar a pessoa e como lidar com pedidos antigos. Não modificar o fluxo de edição por enquanto.
- Considerar também casos de uma compra dividida em várias comandas/modelos, sem presumir que pedidos do mesmo cliente sejam da mesma compra; avaliar como vinculá-los se o usuário desejar.

## Acesso individual por senha

### Combinado para ampliar o padrão de desbloqueio

- Usar como referência o teste de Alexandre: desenho em nove pontos, confirmação do desenho e botão **Confirmar**.
- O padrão deve ser cadastrado em **Administração → Usuários**, uma vez, para uso no celular e no computador.
- Oferecer **Redefinir padrão** na Administração quando a pessoa esquecer o desenho. Pedir confirmação e só substituir o padrão anterior após cadastrar e confirmar o novo.
- Ideia futura: na tela de desbloqueio, mostrar uma orientação discreta como **“Esqueceu seu padrão? Peça à administração para redefinir.”**; a redefinição fica em Administração → Usuários → Senhas de acesso. Não adicionar o aviso até o usuário pedir.
- Alexandre é o primeiro teste; os outros usuários serão incluídos quando o usuário solicitar, sem mudar os acessos deles antes disso.
- A trava inicial de Alexandre é simples, destinada à organização: não equivale à proteção dos dados. Proteger a Administração posteriormente e definir uma recuperação segura antes de considerar os acessos realmente protegidos.
- Ao configurar as permissões, reservar a visão geral do Comercial à gestão; cada vendedor terá acesso à própria área.

Plano para ampliar futuramente aos demais usuários:

- Cada vendedor terá uma senha para acessar sua própria área.
- Cada designer terá uma senha para acessar sua própria área.
- Cada costureiro terá uma senha para acessar sua própria área.
- A área de Administração também terá acesso protegido por senha.
- Ao selecionar seu próprio nome no menu, a pessoa deverá informar sua senha pessoal antes de entrar; por exemplo, ao clicar em PALOMA, será solicitada a senha da Paloma.
- Por enquanto, solicitar senha somente para esses acessos mencionados; não ampliar a exigência para outras áreas sem definição posterior.
- Objetivo: evitar que uma pessoa consulte a área individual de outra sem autorização.
- Antes de implementar, definir com o usuário as permissões da Administração, o acesso aos pedidos compartilhados no fluxo de produção e como criar ou recuperar senhas.
- A proteção deve ser aplicada aos dados, não apenas escondendo opções no menu.

## Separar os acessos do cliente e da equipe

Ideia para implementar futuramente, sem alterar por enquanto os links ou as telas atuais:

- Disponibilizar um link para a área VIP do cliente e outro para o acesso interno da equipe, mantendo os pedidos e seu acompanhamento integrados no mesmo sistema.
- Na tela do cliente, não mostrar o menu hambúrguer nem o atalho de acesso interno; deixar apenas o necessário para acompanhar o pedido.
- Manter o botão **Acesso VIP** na área interna, para a equipe conferir o que o cliente vê.
- Permitir o retorno à área interna pelo botão de voltar do dispositivo ou pelo link interno. Definir na implementação como será o retorno e se uma sessão autenticada permanecerá ativa.
- Avaliar atalhos separados no celular: o aplicativo instalado hoje abre pela página inicial do cliente, e isso pode exigir configuração adicional.
- Proteger efetivamente o acesso interno e seus dados com autenticação e permissões; separar links ou ocultar o menu, por si só, não garante segurança. Considerar o plano de acesso individual por senha acima.

## Resultados Comerciais

### Impressão de relatório mensal — ideia futura

- Permitir escolher o mês e imprimir ou salvar como PDF um relatório detalhado, sem exigir armazenamento do arquivo no app.
- Para cada vendedor, apresentar seus pedidos, nomes dos clientes, valores e totais do mês escolhido.
- Para a gestão, oferecer uma visão geral e a escolha de um vendedor específico ou de todos.
- Antes da implementação, definir com o usuário quais valores e detalhes mostrar, distinguindo vendas pela data do pedido e valores efetivamente recebidos pela data do pagamento.
- Planejar o acesso respeitando as futuras permissões de vendedores e Administração. Não alterar os relatórios existentes até o usuário autorizar.

Criar uma segunda visão dentro de **Administração → Relatórios**, sem adicionar um novo item principal ao menu.

### Navegação proposta

```text
RELATÓRIOS

[ PRODUÇÃO ] [ COMERCIAL ]
```

- **Produção:** mantém a tela atual, seus filtros e cálculos: Vendedor, Designer, Função, Status/Prazo, distribuição do fluxo e detalhamento.
- **Comercial:** nova visão voltada ao desempenho de vendas, com filtros próprios: Mês, Ano, Vendedor e Linha.

### Dados a informar no novo pedido (implementação futura)

- Linha/categoria comercial, em uma seleção com as opções **Linha Padrão** e **Linha Ouro**;
- Valor total do pedido, exibido e salvo no formato monetário brasileiro.

### Ordem planejada no formulário de novo pedido

```text
Cliente
E-mail / telefone / código
Vendedor
Linha do pedido
Observação
Designer
Data do pedido
Data de entrega
Valor total do pedido
Salvar
```

O valor total ficará como o último campo antes de **Salvar**, conforme definido, para concluir as informações comerciais depois dos dados operacionais do pedido.
- Situação comercial, incluindo cancelamento.

### Exemplo de relatório comercial

```text
PALOMA — DEZEMBRO 2026

40 pedidos fechados
10 pedidos Linha Ouro
1 pedido cancelado

Valor total fechado: R$ 25.000,00
Ticket médio: R$ 625,00
```

### Regras para a futura implementação

- Reutilizar a ficha existente, sem criar um sistema paralelo;
- Não misturar filtros de produção com indicadores financeiros;
- Definir antes a regra para pedidos cancelados e alterações de valor;
- Manter os dados, fluxos e relatórios de produção atuais intactos.
