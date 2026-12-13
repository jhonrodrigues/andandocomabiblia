# Portal administrativo: acesso exclusivo pela conta da carteirinha

## Objetivo

Usar o cadastro InPeace como única credencial do portal após a migração, preservando os perfis administrativos locais e as sessões separadas entre portal e app.

## Vínculo e entrada

- Durante a transição, a pessoa entra no portal pela conta administrativa existente. Para vincular, comprova na mesma operação a senha local atual e as credenciais da conta da carteirinha. O servidor valida o InPeace e guarda o identificador retornado em um vínculo administrativo único. O vínculo administrativo fica separado da identidade de membro, inclusive quando a pessoa já usa o app com outro registro local.
- O login pela carteirinha exige vínculo administrativo, conta local ativa e permissão `admin:access`. E-mail, carteirinha ativa ou cadastro no app, por si só, não concedem acesso. Não há criação automática de conta administrativa. Identificadores enviados pelo navegador não são usados como prova de identidade.
- Reusar configuração de chave e IP confiável, validação de origem, limites de tentativas e sessão própria do portal. Senha e token externos não são armazenados ou registrados. Na interface, usar a expressão “cadastro da carteirinha”.
- Usar `id_inpeace`, retornado pelo `/me`, como identificador da conta do provedor. `pessoa_id` pode vir nulo e não será usado como alternativa para autorizar entrada. O vínculo é um para um: repetir o mesmo vínculo é idempotente; trocar a identidade exige revogação explícita.

## Virada

- Primeiro, habilitar o fluxo de vínculo e validar entrada InPeace de pelo menos um administrador ativo. Conferir também quais outras contas da equipe ainda precisam de vínculo.
- Em seguida, ativar modo exclusivo por configuração do servidor. Nesse modo, bloquear emissão de sessão administrativa por senha local, bloquear novos vínculos pelo fluxo de senha local e invalidar sessões administrativas antigas sem comprovação de login InPeace. O portal orienta recuperação pela conta da carteirinha.
- O aplicativo de membros mantém sua identidade e login atuais. O modo exclusivo não deve ser ativado na instalação sem um administrador vinculado e testado.
- A virada é operacional: testar o login pela carteirinha até abrir o painel em uma janela anônima, e fazer isso para toda conta da equipe que deve manter acesso. Marcar o método de autenticação na sessão. Revogar sessões do portal quando o vínculo mudar; revalidar conta ativa e permissão a cada acesso.
- No modo exclusivo, um administrador ativo pode provisionar ou substituir o vínculo de outro integrante com base no identificador verificado por canal oficial da Lagoinha. Em caso de perda de todos os acessos, responsável pela operação recupera acesso fora do portal mediante procedimento documentado, sem manter login local público como contingência.

## Aceite

- Um administrador vinculado entra e mantém as permissões existentes.
- Conta comum, conta sem vínculo, conta desativada e conta sem permissão não obtêm sessão administrativa.
- Vínculo duplicado ou tentativa sem comprovação das duas contas é rejeitado.
- Com modo exclusivo ativo, senha e sessão locais antigas não dão acesso ao portal; a sessão do app não dá acesso ao portal.
