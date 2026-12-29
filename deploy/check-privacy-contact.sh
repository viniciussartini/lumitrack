#!/usr/bin/env bash
# deploy/check-privacy-contact.sh <pasta do frontend>
#
# Falha quando o build de produção publicaria um contato de privacidade que
# não recebe nada: sem a variável, o frontend usa um endereço fictício como
# canal do titular de dados (LGPD Art. 18), sem nenhum erro no build.

set -euo pipefail

frontend="${1:?uso: check-privacy-contact.sh <pasta do frontend>}"
variavel="VITE_PRIVACY_CONTACT_EMAIL"
valor=""

# Mesma precedência do Vite num build de produção: o último arquivo vence.
for arquivo in .env .env.local .env.production .env.production.local; do
    [ -f "$frontend/$arquivo" ] || continue
    linha="$(grep -E "^[[:space:]]*(export[[:space:]]+)?$variavel[[:space:]]*=" "$frontend/$arquivo" | tail -n 1 || true)"
    [ -n "$linha" ] || continue
    valor="${linha#*=}"
    valor="$(printf '%s' "$valor" |
        sed -E 's/\r$//; s/[[:space:]]+#.*$//; s/^[[:space:]]+//; s/[[:space:]]+$//; s/^"(.*)"$/\1/; s/^'\''(.*)'\''$/\1/')"
done

email='^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
ficticio='@(.*\.)?(seu-dominio[^.]*\.|example\.(com|net|org)$)|\.(example|exemplo|test|invalid)$'

if [[ ! "$valor" =~ $email ]] || [[ "${valor,,}" =~ $ficticio ]]; then
    echo "ERRO: $variavel está ausente, vazia ou com um endereço fictício em $frontend." >&2
    echo "Defina um endereço monitorado antes de publicar o frontend (ver DEPLOY.md)." >&2
    exit 1
fi
