# Testadores de IA (mobile-agent-testers) para a 4PetsGo

Ficheiros para usar com o template [pierridotite/mobile-agent-testers](https://github.com/pierridotite/mobile-agent-testers).
Os testadores correm num **repositório separado** (cópia do template); a app não muda.

| Ficheiro | Vai para o repositório dos testadores |
|---|---|
| `personas.json` | substitui o `personas.json` da raiz |
| `briefs/4petsgo.md` | `briefs/4petsgo.md` |

## Configuração (uma vez, no teu computador)

```bash
gh repo create 4petsgo-testers --public --template pierridotite/mobile-agent-testers --clone
cd 4petsgo-testers && ./setup.sh
```

`./setup.sh` cria o par de chaves (os relatórios saem cifrados) e grava nos **GitHub secrets** do repositório
dos testadores o `ARTIFACT_PASSPHRASE` e o token do Claude (`CLAUDE_CODE_OAUTH_TOKEN`, da tua subscrição,
ou `ANTHROPIC_API_KEY`). Nenhuma chave vai para o código.

Depois, no repositório dos testadores:

1. Copia `personas.json` e `briefs/4petsgo.md` deste dossier.
2. **Build de demonstração**: em `.github/workflows/agent-testers.yml`, nos passos
   « Build APK (any framework, log kept private) » e « Build Simulator .app (any framework, arm64, unsigned, log kept private) »,
   acrescenta ao bloco `env:` a linha:
   ```yaml
          EXPO_PUBLIC_DEMO: "1"
   ```
   Sem `.env` no repositório, a build não tem projeto Supabase: contas, pedidos e pagamentos ficam no telemóvel,
   os Pet Sitters são os de demonstração. Sem captcha, sem confirmação por e-mail, sem SMS, sem cartão.
3. `git add -A && git commit -m "4PetsGo personas and brief" && git push`

A app é pública (`joaoflnunes1999-del/4PetsGo`): não é preciso `SOURCE_REPO_TOKEN`.

## Primeira corrida (4 telemóveis)

```bash
gh workflow run agent-testers.yml -f source_repo=joaoflnunes1999-del/4PetsGo -f ref=claude/4petsgo-animal-profiles-d2065s -f app_dir=. -f app_id=com.fourpetsgo.app -f framework=expo -f brief=briefs/4petsgo.md -f ios_personas=lukas,camille -f android_personas=sophie,helga
```

Quando acabar (cerca de 30 a 60 min, com as builds):

```bash
bash scripts/collect.sh <run id>
```

Partilha `runs/<run id>/SUMMARY.md` e as capturas de `runs/<run id>/`.
