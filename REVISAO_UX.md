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
