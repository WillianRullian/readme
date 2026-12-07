# Willian README Cards

Serviço próprio e minimalista em **Node.js 22 ESM** (zero dependências de runtime) que gera cartões SVG dinâmicos para o perfil GitHub de [Willian Rullian](https://github.com/WillianRullian) seguindo o sistema visual **Precision Teal & Deep Steel Editorial**.

## Endpoints

| Endpoint | Descrição | Parâmetros Principais |
| :--- | :--- | :--- |
| `GET /api/pin` | Showcase de repositório público (descrição, linguagem principal, licença, tópicos e estrelas/forks quando > 0) | `username`, `repo`, `show_owner`, `show_topics`, `max_topics`, `show_zero_stats` |
| `GET /api/top-langs` | Barra segmentada e grid de principais linguagens (próprios, colaboração e organização) | `username`, `owner_affiliations`, `exclude_repo`, `hide`, `langs_count`, `size_weight`, `count_weight` |
| `GET /api/streak` | Contribuições nos últimos 12 meses, sequência atual (com *grace period* de 1 dia) e maior sequência | `username`, `tz_offset` |

### Parâmetros Comuns
- `theme`: `dark` (padrão) ou `light`
- `locale`: `pt-br` (padrão) ou `en`
- `width`: largura em pixels (`440..1200`, padrão `880`)
- `custom_title`: título customizado no kicker superior (até 48 caracteres)
- `hide_border`: `true` ou `false` (padrão)

## Configuração & Execução Local

Requer Node.js `>= 22` e ao menos um token GitHub configurado nas variáveis de ambiente (`PAT_1`, `PAT_2`, ... ou `GITHUB_TOKEN`):

```bash
npm test      # Suíte unitária e de handlers (node:test, 100% offline)
npm run preview
```

## Licença

MIT
