## [2026-12-26] fix: o simulador recria os medidores ao subir em produção
- **Branch:** fix/444-simulador-reseed-automatico
- **Tipo:** fix
- **O quê:** o compose liga a criação dos medidores de demonstração na subida do simulador, que os perdia em qualquer reinício fora do deploy. O script de seed passa a criar só o que falta, por tópico, e a ligar o que estiver desligado.
- **Arquivos principais:** `docker-compose.yml`, `deploy/seed-simulator-devices.sh`, `deploy/update-production.sh`, `scripts/simulator-devices.test.mjs`, `.agents/docs/DEPLOY.md`, `.agents/docs/SEGURANCA-VPS.md`, `iot-simulator/server/`.
- **Decisões/ADRs:** nenhuma.
- **Pendências:** num reinício da máquina o backend ainda pode subir antes do broker e não tentar de novo (#541). Corrigido junto o comentário com a contagem antiga de medidores (#661).
- **Notas:** o primeiro deploy desta correção roda o script de atualização antigo, que chama o seed já novo; por isso a correção não duplica medidores. Conferido com o simulador real: 11 criados na subida e nenhum a mais depois do seed.
