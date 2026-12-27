# ADR-0029 — Conexão MQTT cifrada fora da rede interna

- **Data:** 2026-12-27
- **Status:** aceita
- **Branch/Issue relacionada:** `epic/665-pendencias-avulsas`, issue #540

## Contexto

O backend conectava ao broker do medidor sempre por `mqtt://`. Usuário e senha do medidor ficam cifrados no banco, mas saíam em texto claro na rede. Em produção e no staging o tráfego não deixa a rede interna. Um medidor de fora dela expunha a credencial.

## Decisão

Destino que `IOT_ALLOWED_HOSTS` não cobre conecta sempre por `mqtts://`. Destino coberto continua em `mqtt://`, a menos que o medidor peça TLS (`extra.tls`). O certificado é sempre verificado, contra as autoridades que o servidor reconhece.

## Alternativas consideradas

- **Deixar a pessoa desligar o TLS em host público** — descartada: a credencial passaria em claro pela internet.
- **TLS só a pedido** — descartada: o padrão continuaria inseguro.
- **Certificado enviado por medidor** — adiada: não há caso real, e `NODE_EXTRA_CA_CERTS` atende quem usa autoridade própria.
- **Protocolo `MQTTS` separado** — descartada: exigiria migração, e o `extra` já guarda a configuração do MQTT.

## Consequências

- Positivas: nenhuma credencial de medidor sai em claro para fora da rede interna.
- Negativas/custos: um medidor já cadastrado com host público deixa de conectar até o broker oferecer TLS. A porta continua sendo a informada no cadastro (em geral, 8883 com TLS). O simulador não fala TLS e só funciona dentro da allowlist.
