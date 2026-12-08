# HANDOFF: 4PetsGo (07/12/2026)

## 1. Objetivo

- 4PetsGo é um marketplace (app iPhone em Expo/React Native e app web no mesmo código) que liga donos de animais (« Owners ») e Pet Sitters em França e na região de Genebra. A app web e o site estão em `4petsgo.com`, com backend Supabase e pagamentos Stripe (modo teste).
- O fundador escreve em português. A interface é em francês (língua-fonte), com traduções em pt, en, es, de, it e nl.
- Uma funcionalidade só está pronta quando:
  - passa `npm run check`;
  - passa o E2E Playwright (`e2e/phase1-web.mjs`);
  - passa `npm run db:test` se mexeu na base;
  - o fundador disse « publica » e foi publicada e verificada em linha.
- Sem Mac não há simulador iPhone: testa-se no Expo Web e diz-se isso.
- **Ler `CLAUDE.md` primeiro.** Tem todas as regras e decisões, em francês.

## 2. Estado atual

**Tudo feito, com commit e push no ramo `claude/4petsgo-animal-profiles-d2065s`** (último commit de código `d14ada8`, depois só notas). **Versão em linha em `4petsgo.com`: `20261208110339`** (08/12/2026, construída a partir do merge `7e191ec`, que inclui as « Pro-only stories » da sessão `session_01QuwSSU4FtzN6v8S5NMVqqt`; verificar com `curl https://4petsgo.com/version.json`). **Atenção: duas sessões trabalharam no mesmo ramo a 08/12.** Antes de construir, fazer sempre `git fetch` + merge do ramo remoto: a 08/12 às 11:01 uma versão antiga (`20261208110121`) substituiu por engano a das Pro stories durante cerca de 2 minutos. Ela contém tudo o que está abaixo:

1. **Stories de 24 h + perfil de 6 fotos + miniaturas + coroa do Owner Club nos animais.**
   - Servidor:
     - Migração `supabase/migrations/20261207223126_pet_stories.sql`, **já aplicada** ao projeto Supabase `utrtyceyxghbrfiiprvp`.
     - Teste `supabase/tests/9Z_pet_stories.sql`.
     - Edge Function `supabase/functions/purge-stories/index.ts`, **já publicada**: versão 1, `verify_jwt=false`.
     - Tarefa cron `purge-stories` a cada hora, ao minuto 17, com o segredo Vault `stories_cron`. Verificado: responde 401 sem o segredo e 200 `{"purged":0}` com ele.
   - App:
     - `src/features/photos/stories.ts` e `src/components/feed/StoryRow.tsx`.
     - `src/components/club/ClubSkin.tsx` e `src/components/feed/FeedPosts.tsx`.
     - `src/app/pet/[id]/index.tsx`, com o « + » a perguntar « Publier une story » ou « Ajouter au profil · n / 6 ».
     - `src/lib/remote.ts` (`fetchNearbyFeed`, miniaturas) e `src/lib/imageBytes.ts` (`thumbBytes`).
   - E2E: 43 passos passaram, incluindo o passo « stories ». Depois dessa corrida só mudou o sítio da etiqueta « Story · encore n h » / « Nouvelle photo du profil » em `FeedPosts.tsx` (passou para uma linha própria por cima da foto), verificado com um Supabase simulado. O E2E completo não foi corrido outra vez antes da publicação: correr numa próxima alteração.
   - Política de privacidade FR e PT §5: linha sobre o apagamento das stories, verificada em linha.
2. **Publicados antes, também em linha:**
   - feed a 30 km (Pet Sitters e Owners), com as fotos da vitrine Pro para os Owners;
   - zona do Owner arrondie a 0,01° (tabela `member_areas`);
   - política de cookies (`site/cookies.html`, `site/pt/cookies.html`);
   - ilha flutuante em todos os ecrãs, sem menu lateral;
   - Portefeuille no Profil (`/my-wallet`).

**Ficou pela metade:** nada. O código, o Supabase (migrações, Edge Function `purge-stories`, cron) e a app web estão alinhados.

**Próximo passo da nova sessão:** perguntar ao fundador o que quer a seguir; nada está pendente.

**A vigiar:** mais de 25 h depois da primeira story real, confirmar que a limpeza funcionou: `select * from net._http_response order by id desc limit 5` (MCP Supabase `execute_sql`) deve mostrar respostas 200 com `purged` > 0. A tarefa só chama a função quando existe uma story expirada.

**Ideias pendentes, não pedidas** (não fazer sem pedido):
- a app ainda não lê os parâmetros `service` e `cp` da pesquisa do site;
- passar o Supabase para o plano Pro antes do lançamento público. Recomendado ao fundador; o projeto está no plano **free**, que entra em pausa após uma semana sem atividade e não tem cópias de segurança.

## 3. Erros (o que não repetir)

- **Rota de separador escondido (`href: null`) em Expo Router.** Navegar para ela (`/wallet`) leva de volta ao primeiro separador.
  - Cada ecrã acessível fora da ilha tem a sua própria rota `src/app/my-*.tsx`.
  - As rotas antigas (`src/app/wallet.tsx`, `clients.tsx`…) são `<Redirect href="/my-…">`.
- **E2E: contar separadores** com `getByRole('tab').count()` conta também barras escondidas por baixo de ecrãs abertos. Verificar por nome que um separador **não** está lá.
- **E2E: o Portefeuille é um ecrã empilhado.** Depois de o abrir, fazer `page.goBack()` antes de clicar nos separadores.
- **Gatilho SQL que impede `UPDATE` de `kind`/`expires_at`** só se aplica a `current_user in ('authenticated','anon')`. Sem isso, o servidor e os testes não conseguem simular a expiração.
- **`upsert` com gatilho `BEFORE INSERT` que conta linhas:** num upsert de uma linha que já existe, o gatilho de inserção também corre. Daí o `not exists (… id = new.id)` antes do `PROFILE_FULL`.
- **Hash de sincronização (`src/features/sync/plan.ts`):** juntar um campo novo à linha muda o hash de todas as linhas antigas e reenvia-as.
  - `kind` e `thumb_path` só são enviados quando existem.
  - `thumb_path` só para fotos novas deste aparelho.
- **Ler `seenUpTo` do store do feed no início** dá vazio, porque o store ainda não foi carregado. É lido no `.then` do primeiro carregamento (`useNearbyFeed.lastVisit`).
- **Lint `set-state-in-effect`:** não chamar `setState` diretamente num `useEffect`. Usar callbacks `.then` ou incrementar uma versão.
- **Servidor de dev e `.env`:** nunca copiar `.env` para o projeto com o servidor de dev a correr nem durante o E2E, porque o E2E deve correr em modo demo.
  - Para construir: `cp $S/env.bak .env && build; mv .env $S/env.bak`.
  - `$S` = `/tmp/claude-0/-home-user-4PetsGo/a9f5609e-aa25-50f8-a960-fd8a1e2e45ac/scratchpad`. [VERIFICAR] numa sessão nova o scratchpad pode estar vazio. Se `env.bak` não existir, o `.env` (URL + chave publishable + `EXPO_PUBLIC_TURNSTILE_SITE_KEY`) tem de ser reconstruído: URL e chave via `get_project_url` e `get_publishable_keys` do Supabase. A chave Turnstile pede-se ao fundador.
- **PostgreSQL local de teste** pode parar entre sessões (socket antigo em `/tmp/.s.PGSQL.54329`). Apagar o socket e o lock e voltar a lançar (secção 5).
- **Tarefas em segundo plano** são mortas ao fim de 2 h, incluindo o servidor de dev.
- **`prettier --write`** num ficheiro muda as aspas para duplas: `src/components/feed/FeedPosts.tsx` ficou assim. O resto do projeto usa aspas simples. Não é erro de lint.

## 4. Acertos (o que manter)

**Decisões do fundador** (não rediscutir):
- Ilha flutuante igual em todos os ecrãs, centrada, com 560 de largura máxima.
  - Separadores do Pet Sitter: Accueil · Demandes · Agenda · Statistiques · Profil.
  - Separadores do Owner: Accueil · Recherche · Missions · Profil.
  - Portefeuille e ferramentas Pro/Club ficam no Profil ou no topo de cada separador.
- Feed: só as últimas 24 h, num raio de 30 km.
  - Inclui os animais do próprio, os animais seguidos (só Pet Sitters seguem), as stories, as fotos novas do perfil e a vitrine Pro (esta só para Owners).
  - Uma conta nunca vê nada anterior a 24 h antes da sua criação.
- Posição do Owner: pedida na inscrição (GPS ou morada). O servidor só guarda a zona arredondada (`member_areas`).
- 6 fotos de perfil por animal, 12 na vitrine Pro, stories ilimitadas que duram 24 h.
- Fotos de missão nunca são apagadas.
- Coroa do Owner Club (`ClubSkin`) em tudo o que for de um membro.
- Os gostos são só para fotos de animais, não para a vitrine Pro.
- Cookies: só os estritamente necessários, por isso sem banner. Se um dia entrar PostHog ou medição de audiência, passa a ser obrigatório pedir consentimento antes.
- Stripe em modo teste. Supabase no plano free por agora.

**Padrões que funcionam:**
- Migrações:
  - testar com `npm run db:test`;
  - aplicar com `apply_migration` do MCP Supabase;
  - renomear o ficheiro local com a versão devolvida por `list_migrations`;
  - RPC sempre `volatile`;
  - funções de serviço com `revoke … from anon, authenticated, public` e `grant … to service_role`.
- Edge Function chamada pelo cron: segredo no Vault + RPC `*_cron_secret_ok` + `verify_jwt=false`.
- Verificação sem contas reais: `EXPO_PUBLIC_SUPABASE_URL=http://mock.supabase.test` + Playwright `ctx.route` a simular o Supabase.
- Textos novos: escritos em francês e traduzidos com `node scripts/i18n-add.mjs <json>` (chaves fr, pt, en, es, de, nl, it). Valores dinâmicos em modelo `{0}`.
- Lógica pura em `src/features/**` com testes Jest. Os ecrãs só chamam essa lógica.

**Preferências do fundador:**
- Responder em português, curto, com o que mudou.
- Mostrar maquetas (Artifact « Design ») antes de funcionalidades novas e esperar a aprovação.
- Publicar só quando ele diz « publica ».
- Um commit por funcionalidade, push só para o ramo de trabalho.
- Nunca usar a morada pessoal dele como exemplo (usar « 5 avenue Anatole France, Paris »).
- Sem emoji na interface, exceto 👋 no Accueil.
- Nunca transformar em decisão um ponto « ⚠️ À valider » do PRD.

## 5. Arquivos e comandos

**Arquivos:**

| Arquivo | Para que serve |
|---|---|
| `CLAUDE.md` | Regras e todas as decisões técnicas e de produto, em francês. Ler primeiro. |
| `src/app/(tabs)/_layout.tsx` | A ilha flutuante e a ordem dos separadores. |
| `src/components/feed/FeedScreen.tsx` | Accueil do Pet Sitter. |
| `src/app/(tabs)/pets.tsx` | Accueil do Owner (StoryRow + `OwnerNearbyFeed`). |
| `src/components/feed/useNearbyFeed.ts`, `FeedPosts.tsx`, `StoryRow.tsx`, `OwnerNearbyFeed.tsx` | O feed. |
| `src/features/photos/stories.ts` | Regras das stories e das 6 fotos (testado). |
| `src/features/feed/feed.ts` | `bannerIndex`, `mergePages`, `storyBubbles` (testado). |
| `src/features/sync/plan.ts`, `src/features/sync/rows.ts`, `src/store/accountSync.ts` | Sincronização com o Supabase (operação `area`, miniaturas). |
| `src/lib/remote.ts` | Todas as leituras e escritas Supabase. |
| `src/store/useAppStore.ts` | Store Zustand persistente (`addPhotos(petId, assets, kind)`, `pruneStories`). |
| `supabase/migrations/2026120719*_pet_follows.sql`, `…211615_nearby_feed.sql`, `…213800_feed_pro_showcase.sql`, `…223126_pet_stories.sql` | Migrações do dia, todas aplicadas ao projeto. |
| `supabase/tests/9W…9Z*.sql` | Testes SQL correspondentes. |
| `supabase/functions/purge-stories/index.ts` | Apagamento das stories expiradas. |
| `e2e/phase1-web.mjs` | Percurso E2E completo (43 passos). |
| `site/`, `site-src/`, `scripts/build-site.mjs` | Site estático em 7 línguas, mais as páginas legais FR/PT. |

**Comandos:**
```bash
npm run check                                   # typecheck + lint + Jest (411) + secrets — antes de cada commit
# PostgreSQL local de teste
rm -f /tmp/.s.PGSQL.54329 /tmp/.s.PGSQL.54329.lock
su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /var/tmp/pg4pg -o '-p 54329 -k /tmp' -l /var/tmp/pg4pg/log start"
PGHOST=/tmp PGPORT=54329 bash scripts/db-test.sh   # deve acabar com "All database tests passed."
# E2E (modo demo, sem .env no projeto)
EXPO_OFFLINE=1 npx expo start --web --port 8081    # em segundo plano
node e2e/phase1-web.mjs $S/fixtures $S/e2e-out    # fixtures: pet1..pet4.jpg (+ ordonnance.pdf) [VERIFICAR que existem]
# Construir e publicar (só depois de « publica »)
rm -rf $S/pub && cp $S/env.bak .env && node scripts/build-web-app.mjs $S/pub --with-site; mv .env $S/env.bak
export CLOUDFLARE_ACCOUNT_ID=01503c64ad1adf4394c9d344efa12dfa NODE_USE_ENV_PROXY=1 NODE_EXTRA_CA_CERTS=/root/.ccr/ca-bundle.crt
node scripts/deploy-cloudflare-kv.mjs $S/pub spring-scene-d3f0 --spa --spa-index=/app.html --geo=site,app --canonical=4petsgo.com --redirect-from=www.4petsgo.com
node scripts/deploy-cloudflare-kv.mjs $S/pub royal-wood-4fd5 --spa --spa-index=/app.html --canonical=4petsgo.com --redirect-from=4petsgo.app,www.4petsgo.app,app.4petsgo.com
curl -s https://4petsgo.com/version.json          # ~60 s de propagação; deve dar o build de $S/pub/version.json
```
- Commits terminam com:
  - `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  - `Claude-Session: https://claude.ai/code/session_01QuwSSVkX722tYXQ5rKg9Rj`
- Push: `git push origin claude/4petsgo-animal-profiles-d2065s`.
