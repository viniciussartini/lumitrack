# Política de Privacidade do LumiTrack

**Versão 1.7 — vigente desde 29/12/2026**

Esta Política de Privacidade descreve como o LumiTrack ("nós", "plataforma")
coleta, utiliza, armazena e protege os dados pessoais dos seus usuários
("você", "titular"), em conformidade com a Lei Geral de Proteção de Dados
Pessoais — LGPD (Lei nº 13.709/2018).

Ao marcar a caixa de aceite no cadastro, você declara ter lido e concordado
com os termos abaixo.

## 1. Quem trata os seus dados (controlador)

O LumiTrack é o controlador dos dados pessoais tratados na plataforma.
Dúvidas, solicitações ou exercício de direitos podem ser enviados para o
canal de privacidade: **{{PRIVACY_CONTACT_EMAIL}}**.

> Aviso: este é um documento-modelo gerado como parte de uma auditoria de
> segurança e conformidade. **O LumiTrack, tal como publicado por nós, é
> permanentemente um ambiente de demonstração e nunca vai operar com
> usuários reais** — não há previsão de "uso em produção" para este
> projeto. Se você fez um fork deste repositório e pretende operar com
> usuários reais, os dados de identificação do controlador e do encarregado
> (DPO) devem ser completados e o texto revisado por um profissional
> jurídico antes de qualquer cadastro real — essa responsabilidade é sua a
> partir do fork, não nossa.

## 2. Quais dados coletamos

| Categoria | Dados | Finalidade |
|---|---|---|
| Identificação | Nome, sobrenome ou razão social/nome fantasia, e-mail | Criar e gerenciar sua conta, autenticação |
| Documentos | CPF (pessoa física) ou CNPJ (pessoa jurídica) | Identificação única do titular, prevenção a fraude |
| Senha | Hash da senha (nunca em texto claro) | Autenticação segura |
| Localização | Endereço, cidade, estado e CEP das propriedades cadastradas | Vincular o consumo de energia ao imóvel monitorado |
| Consumo de energia | Histórico de consumo (kWh) e custo estimado (R$) por propriedade, área ou dispositivo | Geração de relatórios, simulações e alertas de consumo |
| Dispositivos e IoT | Nome, marca, modelo e potência de aparelhos; configuração técnica de conectividade (protocolo, host, porta, endereço) | Monitoramento de consumo em tempo real |
| Sessão | Tokens de autenticação, data de login/logout | Manter sua sessão segura e permitir revogação de acesso |
| Consentimento | Data do aceite e versão da Política aceita | Comprovar a base legal do tratamento (Art. 7º/8º da LGPD) |
| Trilha de auditoria | Endereço IP, navegador (user-agent), data, hora e ação realizada, inclusive no acesso pela demonstração | Segurança e investigação de incidentes; apagada depois de 730 dias |

Não coletamos dados sensíveis (saúde, biometria, origem racial, convicção
religiosa ou política, etc.).

## 3. Base legal do tratamento

- **Consentimento** (Art. 7º, I): obtido no momento do cadastro, mediante
  aceite explícito desta Política e dos Termos de Uso.
- **Execução de contrato** (Art. 7º, V): necessário para prestar o serviço de
  monitoramento de consumo de energia que você contratou.
- **Cumprimento de obrigação legal/regulatória** (Art. 7º, II): quando
  aplicável, para fins fiscais ou de auditoria.
- **Legítimo interesse** (Art. 7º, IX): a trilha de auditoria de segurança.

## 4. Com quem compartilhamos seus dados e onde eles são processados

> **Este é um ambiente de demonstração.** O LumiTrack publicado é uma
> demonstração de portfólio: o **cadastro de novos usuários está
> desabilitado** e as únicas contas existentes são fictícias, criadas com
> dados sintéticos (CPF/CNPJ matematicamente válidos porém nunca emitidos,
> e-mails em domínio inexistente). Não há dado de cadastro de pessoa real.
> Quem entra pela demonstração, porém, tem o endereço IP e o navegador
> (user-agent) registrados com data e hora na trilha de auditoria de
> segurança, apagada depois de 730 dias.

A aplicação publicada em `lumitrack.app.br` roda no **Brasil (São Paulo)**, em
um servidor dedicado próprio: aplicação, banco de dados e simulador ficam na
mesma máquina. O único terceiro envolvido é o **provedor de infraestrutura** (a
empresa que aluga o servidor), que processa exclusivamente em São Paulo.

- **Na produção, não há transferência internacional de dado pessoal**, porque a
  infraestrutura inteira roda no Brasil. O provedor de infraestrutura é
  operador nos termos do Art. 39 da LGPD, pois armazena os dados por nossa
  conta; ele não tem acesso ao conteúdo da aplicação no curso normal da
  operação, e processa integralmente em território nacional. Nenhum outro
  terceiro participa do tratamento.
- Não compartilhamos dados pessoais com terceiros para fins de
  publicidade, venda ou qualquer finalidade não descrita nesta Política.
- Não utilizamos cookies de análise, rastreadores de terceiros ou
  ferramentas de analytics.
- **Envio de e-mail:** nenhum provedor de e-mail (SMTP) está contratado. Como consequência, a redefinição de senha por e-mail não
  está operante. Isso não está planejado para mudar — o que publicamos
  permanece demonstração. Se isso mudar, ou se você
  operar um fork deste projeto com um provedor SMTP, ele passa a ser um
  operador nos termos do Art. 39 da LGPD e esta seção precisa ser
  atualizada com o nome e o país de processamento antes do primeiro e-mail
  real enviado.
- **Relatórios enviados por e-mail a terceiros:** a funcionalidade de envio
  automático de relatórios permite que você indique endereços de e-mail
  (inclusive de outras pessoas, como o síndico ou o contador) para receber
  o relatório em anexo. O relatório contém dados de consumo e o nome da
  propriedade; **você é quem decide** para quem enviar, e o que já foi
  entregue fica fora do nosso controle de exclusão. Os endereços informados
  ficam guardados na configuração até você excluí-la (ou excluir a conta) e
  nunca são registrados em log. Na aplicação publicada, contas de demonstração
  não criam essa configuração e nenhum e-mail real é entregue.

## 5. Como protegemos seus dados

- Senhas armazenadas com hash criptográfico (bcrypt), nunca em texto claro.
- Conexões protegidas por cabeçalhos de segurança HTTP e TLS/HTTPS em produção.
- Controle de acesso: cada usuário só acessa os próprios dados — verificado
  em toda requisição.
- Limitação de tentativas (*rate limiting*) em endpoints de autenticação,
  para reduzir o risco de ataques de força bruta.
- Tokens de sessão podem ser revogados a qualquer momento (logout).
- CPF/CNPJ, endereço e o segredo de autenticação em duas etapas são
  armazenados criptografados (AES-256-GCM), com chaves independentes entre
  si — o comprometimento de uma não expõe as demais.
- Infraestrutura hospedada por um provedor especializado, que atua como
  operador nos termos do Art. 39 da LGPD (ver a seção 4). Nenhum outro
  terceiro tem acesso aos dados.

## 6. Seus direitos como titular (Art. 18 da LGPD)

Você pode, a qualquer momento:

- **Confirmar e acessar** os dados que mantemos sobre você;
- **Corrigir** dados incompletos, inexatos ou desatualizados;
- **Eliminar** sua conta e os dados associados (sujeito às hipóteses de
  retenção legal, quando aplicável);
- **Solicitar a portabilidade** dos seus dados a outro fornecedor de serviço;
- **Revogar o consentimento** e se opor a tratamentos realizados com base nele;
- **Solicitar informações** sobre o compartilhamento de seus dados.

Você pode exercer os direitos de acesso, retificação e eliminação
diretamente na plataforma, na área de configurações da sua conta. Para os
demais direitos, entre em contato pelo canal de privacidade:
**{{PRIVACY_CONTACT_EMAIL}}**. Respondemos em até 30 dias (prazo em dobro
do regime de agente de pequeno porte).

## 7. Retenção e eliminação dos dados

Mantemos seus dados enquanto sua conta estiver ativa e pelo tempo necessário
para cumprir as finalidades descritas nesta Política. Ao excluir sua conta,
os dados pessoais e os dados de consumo associados são removidos da nossa
base de dados, exceto quando a retenção for exigida por obrigação legal.

## 8. Alterações nesta Política

Esta Política pode ser atualizada para refletir mudanças no serviço ou na
legislação aplicável. Alterações materiais terão uma nova versão registrada
nesta página, e poderemos solicitar um novo aceite quando isso ocorrer.

## 9. Contato

Em caso de dúvidas sobre esta Política ou sobre o tratamento dos seus dados
pessoais, entre em contato pelo canal de privacidade: **{{PRIVACY_CONTACT_EMAIL}}**.
