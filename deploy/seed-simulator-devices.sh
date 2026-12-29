#!/usr/bin/env bash
# deploy/seed-simulator-devices.sh
#
# Não faz nada. O simulador grava a configuração num volume e, sem arquivo,
# cria ele mesmo os medidores de demonstração (ADR-0034). Criar o que falta por
# fora desfaria o que o administrador removeu pelo painel.
#
# Fica por uma promoção: o primeiro deploy roda o update-production.sh antigo,
# carregado antes do `git pull`, que ainda chama este arquivo. Apagar depois.

echo "==> seed-simulator-devices.sh não é mais necessário: o simulador restaura os próprios medidores."
