## 2026-12-26 — fix: o e-mail só sai com conexão cifrada

- **O que mudou:** com `SMTP_SECURE=false`, o transporte passou a exigir STARTTLS; antes, um servidor que não o oferecesse recebia credenciais e links em texto claro. O endereço novo, no aviso de troca de e-mail, passou a ser escapado no HTML.
- **Verificação:** dois testes em `email.service.test.ts`, que falhavam antes da correção.
- **Atenção:** um servidor SMTP local sem TLS deixa de funcionar. Mailtrap e Ethereal, os sugeridos para desenvolvimento, oferecem STARTTLS.
- **Pendências:** nenhuma.

## 2026-12-26 — docs: o Profibus é aceito no cadastro, mas não conecta

- **O que mudou:** o RF09 e a arquitetura listavam o Profibus entre os protocolos sem dizer que o adaptador é um stub.
- **Pendências:** nenhuma.
