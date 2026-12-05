# Revisão UX da 4PetsGo · 15 regras (Lei de Jakob)

> **Versão de segurança:** tudo o que existia antes desta revisão é o commit `fc31b05` da branch
> `claude/4petsgo-animal-profiles-d2065s` (já no GitHub). Para voltar atrás: `git checkout fc31b05`,
> ou reverter os commits `ux: …` um a um. A app publicada (versão `20261204232703`) não muda até o fundador dizer «publica».
>
> **Testes:** sem Mac nesta sessão. Tudo é testado no Expo Web com Playwright (390 × 844 e 1280 × 860).
> O que só existe no iPhone (deslizar da borda, puxar para atualizar nativo, vibração) é verificado no código
> e marcado «a testar no iPhone».

## Fase 0 · Conhecer a app

### Stack em 3 linhas
- Expo SDK 58 · React Native 0.88 · TypeScript; corre no iPhone e no web (`react-native-web`: telemóvel < 768 px igual ao iPhone, tablet e computador com menu lateral `SideNav`).
- Navegação: Expo Router (pilha nativa + separadores); modais próprios `Sheet` / `ActionSheet` / `ConfirmSheet`.
- Estado: Zustand persistente (AsyncStorage / localStorage); dados no Supabase (Postgres + RLS, tempo real, Storage), pagamentos Stripe.

### Mapa da app (antes)
```
Arranque
├─ intro (4 páginas de valor, 1.ª vez)
└─ welcome (entrar: Apple · Google · e-mail) ─ « Créer un compte » → onboarding/role
     ├─ onboarding/owner → pet/new (espécie → « Parlez-nous de lui ») → Accueil
     └─ onboarding/sitter → Demandes

OWNER · separadores: Accueil · Recherche · Missions · Profil
│                      (computador: + Mes alertes, Mes économies com o selo Club)
├─ Accueil (pets) ─ Mensagens (messages) · Favoritos (favorites) · Sino (folha)
│   ├─ pesquisa por @ → sitter/[id] → request/new
│   ├─ 3 tuiles de serviço → Recherche
│   ├─ banner (Owner Club → owner-club · conselhos → fiche de soins / Recherche / Missions)
│   └─ Pet Sitters perto → sitter/[id]
├─ Recherche (mapa) ─ pin → ficha → « Envoyer une demande » → request/new
│   └─ lista → seleção múltipla → request/new
├─ Missions ─ request/[id] (negociação → pagar → chat mission/[id] → contrato, avis)
└─ Profil ─ pet/[id] (galeria, about, edit, photo) · profile/edit · settings · owner-club · my-alerts · my-savings

PET SITTER · separadores (telemóvel): Profil · Demandes · Agenda · Portefeuille
│              (computador: + Statistiques · Mes clients · Mes revenus · Ma vitrine)
├─ Profil ─ sino (folha) · banner (Pro / conselhos) · pesquisa @ → owner/[id] → animal/[id]
│   └─ stats · my-clients · my-revenues · my-showcase · sitter/[id] público · profile/edit · settings · pro
├─ Demandes (missions) ─ request/[id] (aceitar / contrapropor) → chat mission/[id]
├─ Agenda ─ Calendário · Férias · Réglages (Pro)
└─ Portefeuille ─ request/[id] · stats

ADMIN · /k7r2-v9q4-m3x8 (só a conta admin, com 2.º fator)
```

### Utilizador típico e as 3 ações diárias
- **Owner** (pessoa com cão/gato que viaja): 1) ver se há resposta dos Pet Sitters (Missions), 2) falar com o Pet Sitter e ver fotos durante a guarda (chat), 3) procurar e pedir um Pet Sitter.
- **Pet Sitter**: 1) responder a pedidos novos (Demandes), 2) gerir a missão no chat (códigos, fotos, First Night), 3) ver agenda e dinheiro.

### Tempo até ao valor (toques, conta já criada)
- **Owner → « Envoyer la demande »**: abrir (Accueil) → tuile « Garde à domicile » (1) → pin no mapa (2) → « Envoyer une demande » (3) → campo de datas (4) → 1.º dia (5) → último dia (6) → « Valider » (7) → « Envoyer » (8). **8 toques.**
- **Pet Sitter → responder**: abrir (abre no **Profil**) → separador Demandes (1) → pedido (2) → « Accepter » (3). **3 toques** (2 se a app abrisse em Demandes).

### Base já existente: as «9 leis» de 03/12/2026 (inventário)
| Lei | Onde está | Onde falta (encontrado nesta revisão) |
|---|---|---|
| 1 Toque que reage (`Tappable`, vibração) | todos os toques (nenhum `Pressable` direto nos ecrãs) | gosto na foto e favorito sem vibração própria → regra 11 |
| 2 Abrir a crescer (`ExpandHost`) | cartões de Pet Sitter, galeria | — |
| 3 Ícones com fundido (`AnimatedIcon`) | corações, olho, separadores | — |
| 4 Elástico no fim (`ElasticScrollView`) | `Screen`, chat, inscrição, painel da Recherche | — |
| 5 Imagens reveladas (`RevealImage`) | avatares, galeria, animal público | — |
| 6 Fundo desfocado (`Sheet`) | todas as folhas | fechar a deslizar para baixo → regra 14 |
| 7 Fitts | botões ≥ 44 pt | — |
| 8 Hick | filtros, Réglages | — |
| 9 Doherty (`Skeleton`, otimista, < 400 ms) | Recherche, animal público, admin, perfis | contrato « Chargement… » texto; erros sem « Réessayer » no animal e no dono → regra 7 |

## Regras
(atualizado no fim de cada regra)

### Regras 1 a 3 · Navegação: propostas à espera de decisão (nada mudado)
- **Regra 1 · No máximo 5 separadores** — 🟡. Telemóvel ✅ (Owner 4, Pet Sitter 4: `app/(tabs)/_layout.tsx`, `OWNER_ORDER`, `SITTER_ORDER`). Computador: o menu lateral do Pet Sitter Pro tem **8 entradas** (Profil, Demandes, Agenda, Statistiques, Portefeuille, Mes clients, Mes revenus, Ma vitrine): nada parece mais importante que o resto. **Proposta**: 5 entradas fixas (Demandes, Agenda, Portefeuille, Statistiques, Profil) + um grupo « Pro » recolhido com Mes clients, Mes revenus, Ma vitrine.
- **Regra 2 · Início à esquerda, Perfil à direita com a foto** — ❌ para o Pet Sitter (Perfil é o 1.º: decisão de 03/12). Cena: o Pet Sitter abre a app para responder a um pedido e cai no Perfil; tem de procurar o separador Demandes (+1 toque, sempre). **Proposta**: Demandes · Agenda · Portefeuille · Profil (com a foto e a pata do nível). Owner ✅ (Accueil à esquerda, Profil à direita) mas o separador Profil usa um ícone genérico: **proposta** — a foto da pessoa no separador.
- **Regra 3 · Criar ao centro** — 🟡. O Owner cria pedidos, mas só a partir da Recherche ou de um perfil. **Proposta** (opcional): substituir nada; acrescentar um botão central « + Demande » na barra do Owner (5 separadores). Recomendo **não** fazer agora: a Recherche já é o caminho natural e 4 separadores leem-se melhor. Pet Sitter ⚪ (não cria nada).

### Regra 4 · Deslizar da borda volta atrás — ✅ (a testar no iPhone)
Prova: `app/_layout.tsx` usa a pilha nativa do Expo Router (`Stack`, `headerShown: false`), sem `gestureEnabled: false` em nenhum ecrã; o gesto de borda do iOS continua ativo com o cabeçalho próprio (`Screen back`). Os carrosséis (`AdCarousel`, galerias) estão dentro de margens de 16 pt e não começam na borda. Nada a corrigir. Teste: abre um Pet Sitter a partir do Accueil e desliza da borda esquerda → volta ao Accueil.

### Regra 5 · Puxar para atualizar — ❌ → ✅
Antes: nenhum `RefreshControl` em toda a app (`grep RefreshControl` vazio). Cena: o Owner espera a resposta de um Pet Sitter na aba Missions, puxa a lista para baixo como no WhatsApp… e nada acontece; fica sem saber se a lista está atualizada.
Correção: `Screen` ganha `onRefresh` com o `RefreshControl` nativo (cor da marca); `refreshAll` (`store/accountSync.ts`) relê pedidos, missões, carteira e agendas. Ligado a: Accueil, Missions / Demandes, Portefeuille, Agenda, Profil, Messages. No web o gesto não existe (o tempo real e a releitura ao voltar à página mantêm tudo atualizado).
Teste (iPhone, 30 s): na aba Demandes, puxa a lista para baixo → aparece a roda verde e fecha-se quando a lista é relida.

### Regra 6 · X fecha, seta volta — 🟡 → ✅
Inventário: todos os ecrãs da pilha usam a seta (`Screen back`, `OnboardingShell`, chat `mission/[id]`); a visionneuse de fotos (`pet/[id]/photo.tsx`, `fullScreenModal`) usa o X — correto, é uma janela; as folhas (`Sheet`) fecham com « Fermer », a pega e um toque fora (no computador, Esc). Trocados: **dois X que não fecham nada mas apagam** — retirar um medicamento (`pet/[id]/edit.tsx`) e retirar uma foto da vitrine (`ShowcaseGallery`). Cena: o Pet Sitter toca no X de uma foto da vitrine a pensar que fecha uma pré-visualização… e a foto desaparece.
Correção: esses dois botões passam a ter o ícone do caixote do lixo (a confirmação da vitrine vem na regra 14).
Teste: Profil › Ma vitrine (Pro) → cada foto mostra um caixote do lixo, não um X.

### Regra 7 · Nunca um ecrã em branco — 🟡 → ✅
Base já presente: esqueletos (`Skeleton`, `SkeletonLines`) na Recherche, no perfil público do animal, no admin, nas estatísticas; estados vazios (`EmptyState`) em Missions, Portefeuille, Messages, Favoris, Mes clients.
Faltava:
- **Missions / Demandes** (`app/(tabs)/missions.tsx`): logo a seguir ao login, enquanto a primeira leitura corre, aparecia « Aucune demande pour l’instant ». Cena: um Pet Sitter com 3 pedidos abre a app no comboio, vê « Aucune demande » durante 2 s e pensa que perdeu os pedidos. → esqueleto enquanto carrega, e « Connexion impossible · Réessayer » se a leitura falhar (`store/syncStatus.ts`, estado `requests` escrito por `loadRequests`).
- **Perfil público do animal** (`app/animal/[id].tsx`) e **página do dono** (`app/owner/[id].tsx`): uma falha de rede mostrava « Profil introuvable » (como se o animal não existisse). → « Connexion impossible » com « Réessayer ».
- **Contrato** (`app/mission/contract/[id].tsx`): o texto « Chargement… » → esqueleto.
Teste: no browser, abre Demandes com a internet cortada (modo avião) → « Connexion impossible » e « Réessayer »; volta a ligar e toca em « Réessayer » → a lista aparece.

### Regra 8 · Voltar mantém o scroll e os dados — ✅ (sem alterações)
Prova: os separadores (`app/(tabs)/_layout.tsx`) não usam `unmountOnBlur` nem `lazy: false`; cada separador fica montado e guarda a posição. A pilha nativa (`Stack`) mantém o ecrã de baixo vivo quando se abre um perfil ou um pedido; os dados vivem no store Zustand (não há nova leitura ao voltar). Teste: no Accueil desce até aos Pet Sitters, abre um, volta → estás no mesmo sítio.

### Regra 9 · Tocar no separador ativo sobe ao topo; outra vez atualiza — ❌ → ✅
Antes: nenhum `useScrollToTop` nem escuta de `tabPress` nos ecrãs (só o menu lateral emitia o evento). Cena: o Owner desce até ao fim do Accueil, toca outra vez em « Accueil » como faz no Instagram… e nada acontece.
Correção (`components/ui/Screen.tsx`): `useScrollToTop` em todos os ecrãs com scroll (barra de baixo e menu lateral do web); se o ecrã já está no topo, o mesmo toque chama `onRefresh` (regra 5).
Teste: no Accueil desce até ao fundo, toca em « Accueil » → sobe ao topo; toca outra vez → a roda de atualização aparece (iPhone).

### Regra 10 · Páginas seguintes antes do fim — ⚪
Prova: não há listas paginadas infinitas. A Recherche mostra os Pet Sitters de uma zona (raio limitado), Missions / Demandes e Portefeuille listam as missões da pessoa (dezenas, não milhares), o chat carrega a conversa de uma missão. Paginação só faria sentido com milhares de Pet Sitters numa cidade: fica para quando houver volume.

### Regra 11 · Ações que mudam no próprio toque — 🟡 → ✅
Base já presente (lei 9, Doherty): favoritos mudam logo (guardados no aparelho); gostos nas fotos mudam logo e **voltam atrás com aviso** se o servidor recusar (`app/animal/[id].tsx`, `like`); mensagens do chat aparecem logo com 2 visto cinzentos e somem com aviso em baixo do chat se o envio falhar (`store/missions.ts`, `showPending`).
Faltava: a vibração leve no próprio gesto, como no Instagram, no coração dos Pet Sitters (Accueil, Recherche, perfil, Favoris) e no gosto de uma foto. → `toggleFavorite` (`store/favorites.ts`) e `like` chamam `haptic('light')`.
Escolha consciente: **aceitar, contrapropor, pagar e os códigos esperam pelo servidor** (botão com indicador após 400 ms): mexem em dinheiro e num acordo com outra pessoa; mostrar « aceite » antes de o servidor confirmar seria enganar.
Teste (iPhone): no Accueil, toca no coração de um Pet Sitter → enche-se logo e sentes um toque leve.

### Regra 12 · Rascunhos guardados — 🟡 → ✅
Antes: só o contrato guardava o rascunho (`contractDrafts`). Tudo o resto vivia em `useState` e perdia-se ao sair. Cena: uma Pet Sitter preenche metade da inscrição (18 campos), vai à app do banco ver o IBAN, volta… e o formulário está vazio. Ou: o Owner escreve uma mensagem longa no chat, recebe uma chamada, e a mensagem desaparece.
Correção: `useDraft` (`store/drafts.ts`, guardado no aparelho, chave própria `4petsgo-drafts`), mesmo uso que `useState`. Aplicado a: mensagem do chat (por missão), avaliação (critérios e comentário), First Night Update, nova demande (preço proposto e nota), inscrição Owner (nome, e-mail, morada) e inscrição Pet Sitter (todos os campos menos a palavra-passe). Apagados quando enviados (`dropDrafts`) e **todos** ao sair da conta ou ao apagá-la (outra pessoa pode usar o aparelho).
Teste: no chat, escreve « Bonjour », volta atrás, reabre a missão → « Bonjour » continua lá.

### Regra 13 · Permissões só no momento certo — 🟡 → ✅
Prova de que nada é pedido no arranque: `requestForegroundPermissionsAsync` só em `lib/ownerLocation.ts` (botão « Autoriser la géolocalisation » da Recherche, que já mostra antes a carta « Où cherchez-vous ? » com o benefício, e « Utiliser ma position »); câmara e fotos só ao tocar em « Appareil photo » / « Photothèque » (`usePhotoPicker`, `profile/edit`, inscrição, vitrine, chat); notificações do browser só com a carta « Soyez prévenu dès qu’une demande arrive · Activer » (Missions / Demandes). Os textos do iPhone explicam o benefício (`app.json`, plugins `expo-image-picker` e `expo-location`).
Falhava: **a câmara do chat**, se recusada, não fazia nada (`app/mission/[id].tsx`, `if (!perm.granted) return;`). Cena: o Pet Sitter toca na câmara para enviar uma foto do cão ao dono, já tinha recusado o acesso uma vez… e nada acontece, toca outra vez, nada. → mensagem em baixo do chat: « Autorisez l’accès à l’appareil photo dans les Réglages pour envoyer une photo. »
Por decidir (texto existente): a frase da câmara no iPhone fala só da galeria do animal; recomendo acrescentar « … ou envoyer une photo dans le chat de la mission ».
Teste (iPhone): recusa a câmara, abre um chat, toca na câmara → aparece a mensagem a explicar.

### Regra 14 · Ações rápidas numa folha que sobe de baixo — 🟡 → ✅
Base já presente: todas as ações passam por `Sheet` / `ActionSheet` / `ConfirmSheet` (nenhum `Alert.alert` com botões); toque fora fecha; ações destrutivas a vermelho com confirmação para apagar fotos do animal, cancelar uma missão, apagar a conta.
Faltava:
- **Fechar a deslizar para baixo**: as folhas só fechavam com « Fermer » ou um toque fora (`components/ui/Sheet.tsx`). Cena: o Owner abre « Partager le profil », tenta fechar puxando a folha para baixo como em qualquer app do iPhone… e ela não se mexe. → a pega e o título seguem o dedo; passa dos 90 pt ou um gesto rápido → fecha; senão volta ao sítio com uma mola.
- **Retirar uma foto da vitrine** apagava logo, sem confirmação (`ShowcaseScreen`) → « Retirer cette photo ? » a vermelho.
- **« Libérer tous mes jours de vacances »** apagava todas as férias de uma vez (`app/(tabs)/agenda.tsx`) → confirmação a vermelho.
Teste (telemóvel): abre uma folha qualquer (por exemplo o sino do Pet Sitter) e puxa-a para baixo pela pega → fecha.

### Regra 15 · Links abrem o conteúdo exato, mesmo sem sessão — ❌ → ✅ (links) · ⚪ (push)
Antes: um link partilhado (`https://4petsgo.app/request/4PG-…`, `/mission/…`, `/sitter/…`, `/animal/…`, `/owner/…`) aberto num aparelho sem conta mostrava « Demande introuvable » ou um ecrã vazio; depois do login, a pessoa caía no Accueil e tinha de procurar o pedido. Cena: o Pet Sitter recebe por e-mail o link de um pedido, abre-o no telemóvel onde ainda não entrou, vê « introuvable », entra… e está no Profil, sem o pedido.
Correção: `DeepLinkGate` (montado em `app/_layout.tsx`): numa página de membro sem conta, guarda o caminho e abre « Me connecter »; depois do login (e-mail, Google, link do e-mail, ecrã de entrada) `takeReturnTo` leva ao conteúdo exato. Só caminhos da própria app (`safeReturnTo`, testado em `features/navigation/__tests__/deepLink.test.ts`: nunca outro site). O « voltar » de um ecrã aberto assim leva ao Accueil quando não há histórico (`Screen back`: `router.canGoBack() ? back : replace('/')`). Notificações push ainda não existem (⚪).
Teste: numa janela privada, abre o link de um pedido → aparece o ecrã de entrada; entra → abre esse pedido.

---

## Relatório final

### 1. Nota de UX
**Antes: 46 / 100 · Depois: 89 / 100** (regras aplicáveis: 14 — a 10 não se aplica; inteira se cumpre, metade se parcial).
Antes, a base técnica era boa (as « 9 leis »), mas faltavam os gestos que toda a gente faz sem pensar (puxar para atualizar, tocar no separador para subir, fechar uma folha a deslizar) e várias situações deixavam a pessoa sem saber o que se passava (lista vazia a carregar, link perdido, rascunho apagado). Depois, só ficam por decidir as 3 regras de navegação, que mudam decisões anteriores.

### 2. Tabela das 15 regras
| # | Regra | Antes | Depois | Impacto | Onde a pessoa ficava confusa | Ficheiros |
|---|---|---|---|---|---|---|
| 1 | ≤ 5 separadores | 🟡 | 🟡 (proposta) | 🟠 | menu lateral do Pet Sitter Pro com 8 entradas | — (por decidir) |
| 2 | Início à esquerda, Perfil à direita com foto | 🟡 | 🟡 (proposta) | 🔴 | Pet Sitter abre a app no Perfil e procura os pedidos | — (por decidir) |
| 3 | Criar ao centro | 🟡 | 🟡 (proposta) | 🟢 | Owner sem botão « nova demande » | — (por decidir) |
| 4 | Deslizar da borda volta | ✅ | ✅ | — | — | — |
| 5 | Puxar para atualizar | ❌ | ✅ | 🟠 | puxar a lista de pedidos não fazia nada | `Screen.tsx`, `accountSync.ts`, 6 ecrãs |
| 6 | X fecha, seta volta | 🟡 | ✅ | 🟢 | X que apagava fotos e medicamentos | `ShowcaseGallery.tsx`, `pet/[id]/edit.tsx` |
| 7 | Nunca ecrã em branco | 🟡 | ✅ | 🔴 | « Aucune demande » enquanto carregava; « introuvable » sem rede | `missions.tsx`, `syncStatus.ts`, `animal/[id]`, `owner/[id]`, contrato |
| 8 | Scroll mantido | ✅ | ✅ | — | — | — |
| 9 | Toque no separador sobe / atualiza | ❌ | ✅ | 🟢 | tocar outra vez em « Accueil » não fazia nada | `Screen.tsx` |
| 10 | Páginas antes do fim | ⚪ | ⚪ | — | listas curtas | — |
| 11 | Ações otimistas + vibração | 🟡 | ✅ | 🟢 | coração sem resposta tátil | `store/favorites.ts`, `animal/[id]`, 4 ecrãs |
| 12 | Rascunhos guardados | 🟡 | ✅ | 🔴 | inscrição e mensagens perdidas ao sair | `store/drafts.ts`, chat, avis, First Night, demande, inscrições |
| 13 | Permissões no momento certo | 🟡 | ✅ | 🟠 | câmara do chat recusada: nada acontecia | `mission/[id].tsx` |
| 14 | Folhas de baixo, destrutivas confirmadas | 🟡 | ✅ | 🟠 | folha não fechava a deslizar; vitrine e férias apagadas sem perguntar | `Sheet.tsx`, `ShowcaseScreen.tsx`, `agenda.tsx` |
| 15 | Links abrem o conteúdo | ❌ | ✅ | 🔴 | link partilhado → « introuvable », depois Accueil | `DeepLinkGate.tsx`, `deepLink.ts`, `useSignIn`, `callback`, `welcome` |

Cálculo: antes 2 ✅ (regras 4, 8) + 9 🟡 × 0,5 + 3 ❌ (5, 9, 15) = 6,5 / 14 = **46**; depois 11 ✅ + 3 🟡 × 0,5 (regras 1 a 3, por decidir) = 12,5 / 14 = **89**.

### 3. Mapa da app depois
Igual ao da Fase 0 (nenhum separador mudou: as regras 1 a 3 esperam a tua decisão), com:
- `owner/[id]` acessível pela pesquisa @ do Pet Sitter (antes desta revisão);
- qualquer página de membro aberta sem conta → `welcome?signin=1` → a mesma página depois do login.
Toques até ao valor: **Owner 8** (sem mudança) · **Pet Sitter 3** (2 se aceitares a proposta da regra 2).

### 4. Os 3 momentos em que mais pessoas desistiam
1. **O link perdido** — « Recebes por e-mail o link de um pedido, tocas, a app diz *introuvable*; entras e estás no Accueil, sem o pedido. » → agora entras e abre-se o pedido.
2. **A lista vazia que mente** — « Abres Demandes no comboio, a rede demora, vês *Aucune demande pour l’instant* e fechas a app. » → agora vês o esqueleto da lista e, se a rede falhar, « Connexion impossible · Réessayer ».
3. **O formulário apagado** — « Estás a meio da inscrição de Pet Sitter, sais para ver o IBAN, voltas e está tudo vazio. » → agora tudo o que escreveste continua lá (menos a palavra-passe).

### 5. 15 testes de 30 segundos (telemóvel)
1. Pet Sitter no computador: conta as entradas do menu lateral (hoje 8) — decide a proposta da regra 1.
2. Pet Sitter: abre a app → hoje cai no Profil (regra 2, por decidir).
3. Owner: procura um botão central para criar uma demande → não há (regra 3, por decidir).
4. iPhone: abre um Pet Sitter e desliza da borda esquerda → volta.
5. iPhone: em Demandes, puxa para baixo → roda verde, lista relida.
6. Ma vitrine: cada foto tem um caixote do lixo (não um X).
7. Modo avião: abre Demandes → « Connexion impossible · Réessayer ».
8. Accueil: desce, abre um Pet Sitter, volta → mesma posição.
9. Accueil: desce até ao fim, toca em « Accueil » → sobe; toca outra vez → atualiza.
10. (Não se aplica.)
11. iPhone: toca no coração de um Pet Sitter → enche-se logo, com um toque leve.
12. Chat: escreve « Bonjour », volta atrás, reabre → o texto continua lá.
13. iPhone: recusa a câmara, toca na câmara do chat → mensagem a explicar.
14. Abre uma folha e puxa-a para baixo → fecha; « Libérer tous mes jours de vacances » → pede confirmação a vermelho.
15. Janela privada: abre o link de um pedido → entrada → depois do login, o pedido.

### 6. O que só tu podes decidir (com recomendação)
**Decidido a 05/12/2026: regras 1, 2 e texto da câmara aplicados; regra 3 recusada.**
- **Regra 2 (recomendo SIM)**: separadores do Pet Sitter **Demandes · Agenda · Portefeuille · Profil**, com a foto e a pata do nível no separador Profil; e a foto do Owner no separador Profil dele. Poupa 1 toque em cada abertura e põe o trabalho do dia à frente.
- **Regra 1 (recomendo SIM)**: menu lateral do Pet Sitter com 5 entradas + um grupo « Pro » recolhido (Mes clients, Mes revenus, Ma vitrine).
- **Regra 3 (recomendo NÃO por agora)**: botão central « + Demande » para o Owner; a Recherche já é o caminho e 4 separadores leem-se melhor.
- **Texto da câmara no iPhone** (recomendo SIM): acrescentar « … ou envoyer une photo dans le chat de la mission ».

### 7. Próximos passos (para a 4PetsGo, por impacto)
1. **Pedido em menos toques para o Owner** (8 → 4): datas da última pesquisa já preenchidas na demande e « Envoyer » logo na ficha do mapa quando datas e animal já são conhecidos.
2. **Notificações push** (iPhone e web push) que abrem o pedido ou o chat exato, usando o `DeepLinkGate` desta revisão — hoje só há notificações com a app aberta.
3. **Primeira resposta do Pet Sitter em 1 toque**: botões « Accepter » / « Contre-proposer » diretamente no cartão do pedido em Demandes, sem abrir o detalhe.
