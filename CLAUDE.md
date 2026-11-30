# 4PetsGo — CLAUDE.md

Marketplace iOS reliant Owners (propriétaires d'animaux) et Pet Sitters, en France et en Suisse.
Docs produit : [`docs/PRD.md`](docs/PRD.md) · [`docs/ROADMAP.md`](docs/ROADMAP.md).

**Phase actuelle : Phase 2 en cours.** Le schéma Supabase, la RLS et la négociation côté serveur sont faits et testés sur PostgreSQL local. Le branchement de l'app à Supabase attend le projet du fondateur.

## Règles de travail

- Avant chaque phase : rédiger un plan court et **attendre l'approbation du fondateur**.
- Un commit par fonctionnalité opérationnelle, avec un message clair. Ne pousser que sur la branche de travail.
- Une fonctionnalité n'est terminée qu'après avoir été **testée dans le simulateur iPhone (Argent)**. Si aucun Mac n'est disponible, la tester sur Expo Web via Playwright **et le signaler**.
- Ne jamais transformer un point « ⚠️ À valider » du PRD en décision définitive.
- Aucun bouton qui ne fait rien. Aucun écran « Bientôt disponible » ou « Coming soon ».
- **Aucune clé secrète dans l'application** (Supabase service role, Stripe secret, Resend, etc.). Elles vivent uniquement dans les Edge Functions, à partir de la phase 2.
- Textes de l'interface écrits en **français** (langue source), traduits en **portugais (Portugal)** par `src/i18n/pt.ts`. Tout nouveau texte doit y recevoir sa traduction. Code, identifiants et commits en **anglais**.

## Commandes

```bash
npm install
npx expo start            # serveur de dev (i = simulateur iOS, w = web)
npm run ios               # build natif + simulateur (macOS + Xcode requis)
npm run web               # Expo Web (test sans Mac)
npm run typecheck         # tsc --noEmit
npm run lint              # expo lint
npm test                  # Jest (logique métier)
npm run check             # typecheck + lint + tests — à lancer avant chaque commit
npm run db:test           # migrations + tests RLS/négociation + test de concurrence (PostgreSQL local, PGHOST/PGPORT)
# E2E Expo Web (sans Mac) : lancer le serveur web, puis
node e2e/phase1-web.mjs <dossier-photos-jpg pet1..pet4> <dossier-captures>
EXPO_OFFLINE=1 npx expo install <pkg>   # ajouter une dépendance compatible avec le SDK (offline si api.expo.dev est bloqué)
```

## Stack

- Expo SDK 58, React Native 0.88, React 19.3, Expo Router (routes typées), TypeScript strict, React Compiler activé.
- État local : **Zustand** + `persist` (AsyncStorage). Ce stockage sera remplacé par Supabase en phase 2.
- Police : police système (San Francisco sur iOS), aucune police embarquée.
- Icônes : `@expo/vector-icons` (Feather et MaterialCommunityIcons).
- Images : `expo-image` pour l'affichage, `expo-image-picker` pour la caméra et la photothèque.
- Tests : Jest (`jest-expo`) pour la logique pure, dans `src/features/**/__tests__`. Le parcours E2E Playwright sur Expo Web est dans `e2e/phase1-web.mjs` (onboarding → animal → galerie → recherche → négociation → verrouillage → Pet Sitter).
- À venir : Supabase (Postgres, RLS, Auth Apple, Storage, Edge Functions), Stripe Connect, Superwall/StoreKit, PostHog, Sentry, Resend.

## Architecture

```
src/
  app/                     # Routes Expo Router (1 fichier = 1 écran). Aucune logique métier ici.
    _layout.tsx            # Stack racine, attente du store persistant, garde d'onboarding
    index.tsx              # Redirection : onboarding ou onglets
    welcome.tsx, onboarding/*
    (tabs)/                # Onglets : Accueil · Recherche (carte) · Missions · Profil
    pet/                   # Création, profil, « À propos », modification, visionneuse
    sitter/[id].tsx        # Profil public d'un Pet Sitter
    request/               # Nouvelle demande, détail et négociation
  theme/                   # DESIGN SYSTEM — tokens.ts (couleurs, typo, espacements, rayons, ombres)
  components/ui/           # Composants réutilisables (Text, Button, Card, Input, Chip…)
  features/
    pricing/               # Moteur de prix pur (centimes entiers) + config FR/CH
    booking/               # Machine à états de la négociation (pure) + verrouillage
    pets/                  # Races, gabarit, âge
    sitters/               # Pet Sitters de démonstration + classement de la recherche
    levels/                # Niveaux Paw Points et commission selon le niveau
  store/                   # Store Zustand persistant (utilisateur, animaux, photos, demandes)
docs/                      # PRD, roadmap
.claude/skills/            # Skills : Superpowers, Supabase, Superwall, Argent (voir SOURCES.txt)
```

## Décisions techniques

- **Design system** : toute couleur, taille, espacement ou rayon vient de `@/theme`. Pas de valeur en dur dans les écrans.
- **Identité visuelle v5** (29/11/2026, refonte complète demandée par le fondateur, revue selon les Human Interface Guidelines d'Apple avec le skill `apple-design` (github.com/dickwu/apple-design-skill) ; inspirations : Uber, Vinted, Instagram, et WhatsApp pour le chat ; remplace la v4) :

  | Rôle | Couleur | Token |
  |---|---|---|
  | Fond de l'app, cartes (plates, filet `colors.border`, sans ombre) | Blanc `#FFFFFF` | `colors.background`, `colors.surface` |
  | Fond groupé iOS, champs, filtres au repos, étiquettes | Gris `#F2F2F7` | `colors.groupedBackground`, `colors.field`, `colors.surfaceMuted` |
  | **La** action principale de l'écran, filtre et onglet actifs (comme Uber) | Noir `#111111` | `colors.action`, `colors.selected` |
  | Vert de la marque : liens, coche « vérifié », succès, bouton d'envoi du chat | Vert `#11704F` | `colors.primary`, `colors.success`, `colors.sendButton` |
  | Surfaces douces de la marque (bandeau du profil Pet Sitter, « Confirmée ») | Vert pâle `#EAF6F0` | `colors.brandSurface`, `colors.successSoft` |
  | Récompenses, Paw Points, étoiles | Jaune `#F2A900` / `#FFF3DC` | `colors.accent*` |
  | Texte, texte secondaire | `#111111`, `#6B6B70` | `colors.text`, `colors.textMuted` |
  | Chat (à la WhatsApp) : fond beige, mes bulles vertes, les autres blanches | `#EFEAE2`, `#D7F5CC` | `colors.chatBackground`, `colors.bubbleOwn` |
  | Écran d'entrée uniquement (accordé au logo vert) | Sauge `#CDD8C4` | `colors.welcomeBackground` |

  - **Typographie** : **police système** (San Francisco sur iOS), plus aucune police embarquée. Échelle iOS à la taille Dynamic Type par défaut : Large Title 34 (`displayL`), Title 2 22 (`displayM`), Title 3 20 (`displayS`), Headline 17 semibold (`title`), Body **17** (`body`), Subheadline 15 (`callout`), Footnote 13 (`caption`).
  - **Formes** : boutons principaux en rectangle arrondi de 12 pt et 52 pt de haut, noirs. Les petits boutons, les filtres et les pilules de section sont des capsules grises (noires une fois sélectionnées, comme Vinted). Cartes de 16 pt, plates, avec un filet. Au plus un ou deux boutons noirs par écran ; les autres actions sont grises (`secondary`) ou en texte vert (`ghost`).
  - **Navigation** : grand titre iOS aligné à gauche sur fond blanc (`Screen hero`), sans bandeau coloré. La barre d'onglets compte **4 onglets : Accueil · Recherche · Missions · Profil** (décision du 30/11/2026). C'est une **île flottante fixe** (décision du 01/12/2026) : une pilule blanche avec une ombre douce, posée à 16 pt des bords et au-dessus de l'indicateur d'accueil (`layout.tabBarHeight`, `layout.tabBarInset`), le contenu défile dessous. Les écrans d'onglets réservent sa place avec `useTabBarSpace()` (`Screen` le fait pour le défilement et le pied d'écran ; la fiche de la carte de Recherche aussi). L'onglet actif est en **terracotta** (`colors.tabActive`) avec une icône pleine, comme sur la maquette d'accueil, et les autres sont en gris avec une icône au trait.
  - **Accueil** (`app/(tabs)/pets.tsx`), reproduit de la maquette du fondateur du 30/11/2026, sur fond crème `colors.homeBackground`, de haut en bas :
    - « Bonjour Julie 👋 ». C'est le **seul emoji autorisé**, à la demande du fondateur. À droite, trois boutons ronds (`IconButton`), dans cet ordre (décision du 01/12/2026) : **Messages** (`app/messages`), **Favoris** (`app/favorites.tsx`), puis la cloche (feuille de notifications : propositions qui attendent la réponse de l'Owner, avec un point terracotta).
    - Le grand titre « Prêt pour une nouvelle aventure ? » avec une grande patte vert pâle à droite.
    - Un champ blanc « Rechercher un pet sitter… », qui cherche **par nom d'utilisateur** (`searchSittersByHandle` : « @ines », « Inès » ou « INES41 » trouvent `Ines41`).
    - 3 tuiles de service (Garde à domicile, Visite à domicile, Promenade), qui ouvrent la Recherche avec ce service.
    - Le bandeau vert « Votre animal entre de bonnes pattes ! », avec la photo d'un golden retriever (Unsplash, voir `CREDITS.md`).
    - « Nos pet sitters près de chez vous » : les 3 plus proches dans le pays de l'Owner, avec photo, note, ville et distance, et un **cœur favori** (`favoriteSitterIds`, store v5). « Voir tout » ouvre la Recherche.
    - Les animaux ne sont plus sur l'Accueil (décision du 01/12/2026) : ils sont dans l'onglet Profil.
  - **Messages** (01/12/2026) : `app/messages/index.tsx` liste toutes les conversations, la plus récente en premier (`buildInbox`, `features/messages/inbox.ts`, testé) : les chats de mission et les **messages directs** (`directChats` du store v6, clé = identifiant de l'autre membre). Un message direct s'écrit depuis l'icône bulle en haut du profil d'un Pet Sitter (`sitter-message`) et s'ouvre dans `app/messages/[id].tsx`, avec la même mise en page que le chat de mission (texte, photo, document). Les messages vers un Owner ou depuis le profil d'un animal attendent les profils des autres membres (phase 2, Supabase) : `PeerKind` prévoit déjà `owner`.
  - **Recherche = carte** (`app/(tabs)/search.tsx`, maquette du fondateur du 30/11/2026) :
    - Position de l'Owner : la **géolocalisation** (`expo-location`, autorisation « pendant l'utilisation », justifiée dans `app.json`) ou, si elle est refusée, **son code postal** (décision du 30/11/2026 : plus de listes de villes France / Suisse dans `LocationSheet`). La rue est facultative. Le code postal est obligatoire et validé par `parsePostalCode` (`features/location/postalCode.ts`, testé) : 5 chiffres pour la France (département), 4 pour la Suisse (zone postale), 9485 à 9498 pour le Liechtenstein, et les DOM sont refusés. Sur iOS, Apple géocode « rue + code + pays » ; sinon, le centre approximatif de la zone du code est utilisé. Cette position est stockée dans `owner.location` et ne s'affiche jamais publiquement. La ville la plus proche du même pays fixe le pays et la monnaie.
    - Tant qu'aucune position n'est connue, la carte est **floutée** (`expo-blur`) derrière la carte « Où cherchez-vous ? », avec « Autoriser la géolocalisation » et « Ajouter mon adresse ».
    - En haut : un champ en pilule (le lieu, qui ouvre `LocationSheet`), les **Filtres** avec un badge du nombre de filtres actifs, et la **liste**, puis les filtres de service Garde, Visite et Promenade.
    - **Filtres de carte** (`features/sitters/mapFilters.ts`, testé, dans `useSearchStore.filters`) : en plus de l'animal, de la date et de la durée, on peut filtrer sur la distance maximale (2, 5, 10 ou 20 km), la note minimale (4 ou 4,5), le prix moyen maximal, l'identité vérifiée, un jardin et « sans animaux au foyer » (ces deux filtres pour la garde seulement), et les favoris. Un Pet Sitter sans historique de prix passe le filtre de prix. Le bouton « Voir N Pet Sitters » montre le résultat en direct, et « Réinitialiser » efface les filtres.
    - **« Rechercher dans cette zone »** : quand l'Owner déplace ou zoome la carte assez loin (`areaChanged` : centre déplacé de plus de 15 % du rayon, ou rayon changé de plus de 25 %), une pilule apparaît. Elle relance la recherche sur la zone visible. Sur iPhone, seuls les gestes de l'utilisateur comptent (`isGesture`). Enregistrer une nouvelle position recentre la carte et revient à la recherche autour de l'Owner.
    - Les Pet Sitters correspondants apparaissent en **pins en forme de patte** (verts, terracotta une fois sélectionnés), avec un point bleu pour l'Owner. Toucher un pin ouvre la fiche du bas (`SitterMapCard`) : photo, note, ville et distance, **niveau et Paw Points** (`LevelBadge`, comme dans la vue liste : chaque Pet Sitter de la Recherche les affiche, décision du 01/12/2026), cœur favori, **prix moyen** (libellé simplement « Prix moyen ») et « Voir le profil ».
    - **Prix moyen** (décision du 30/11/2026, seul prix montré avant la demande) : la moyenne des **10 dernières gardes** du Pet Sitter pour le même service et le même type d'animal, arrondie à 10 centimes (`averageRecentPrice`, testé). Il s'affiche « CHF 36.80 / nuit » (« / visite », « / promenade »), sans jamais mentionner le poids. Sans historique, le texte devient « prix à négocier dans la demande ». Les Pet Sitters de démo ont un historique généré de façon déterministe.
    - Sur iPhone, la carte est **Apple Plans** (`react-native-maps`, sans clé). Sur le web de démo, les tuiles externes sont bloquées : `SitterMap.web.tsx` dessine une carte schématique qu'on peut faire glisser (`MapView2D`, `panView`), où les pins gardent leurs positions relatives réelles.
    - La **vue liste** (bouton liste) garde le classement complet et l'envoi d'une demande à plusieurs Pet Sitters.
  - **Nouvelle demande** (`app/request/new.tsx`, décision du 01/12/2026) : les dates restent **modifiables** dans la demande (jour de début et nombre de jours), y compris quand elle part du profil d'un Pet Sitter. Changer les dates garde les Pet Sitters choisis (`useSearchStore.editRequest`) ; un Pet Sitter indisponible aux nouvelles dates (`isAvailableOn`, testé) est signalé « Indisponible à ces dates » et ne reçoit pas la demande. Sans animal choisi (demande ouverte depuis l'Accueil), le premier animal compatible est pris, et des pastilles permettent d'en choisir d'autres.
  - **Profil (Owner)** : sous le nom, seulement un pin et la ville (plus de libellé « Ville » ni de bouton « Changer de ville », décision du 01/12/2026). Un **crayon** ouvre `app/profile/edit.tsx` (photo de profil ronde, appareil photo ou photothèque, et prénom ; le nom d'utilisateur ne change pas). Une section « Mes animaux » liste chaque animal comme un sous-profil (photo, nom, race ; son nom `@Pistache.Julie41` reste privé jusqu'au partage). Chaque ligne ouvre le profil de l'animal, et « Ajouter un animal » ouvre la création.
  - **Réglages** (roue en haut à droite du Profil, `app/settings.tsx`) : **langue** (Français ou Português), **pays et monnaie** (France · € ou Suisse · CHF ; changer de pays efface la position de recherche, `setOwnerCountry`), ma position (avec « Effacer ma position »), mes favoris, nom d'utilisateur (copier), **« Supprimer mon compte et mes données »** (déplacé depuis le Profil) et la version. Pas de réglage de notifications tant que les notifications push n'existent pas.
  - **Noms d'utilisateur des Pet Sitters** : `handle` (prénom suivi de l'âge pour les Pet Sitters de démo, par exemple `Ines41` ; prénom suivi de 2 chiffres pour un nouveau compte, voir « Noms d'utilisateur »). Il est affiché en vert sous le prénom, sur le profil public.
  - **Interaction et accessibilité** (29/11/2026, audit avec le skill `ui-ux-pro-max`, github.com/nextlevelbuilder/ui-ux-pro-max-skill ; son système de design proposé, « claymorphism » orange et bleu, a été écarté au profit de la v5 validée) :
    - Tout élément tactile passe par `Tappable` (`components/ui/Tappable.tsx`), jamais directement par le `Pressable` de react-native. Il donne un retour visuel au toucher (opacité `motion.pressedOpacity`, sans décaler la mise en page) et une zone tactile élargie (`hitSlop`) jusqu'à environ 44 pt. Un style sous forme de fonction gère lui-même l'état `pressed`.
    - Les icônes (`Icon`) sont **décoratives par défaut** et masquées pour VoiceOver. Il faut passer `accessibilityLabel` quand une icône porte seule une information.
    - Les photos apparaissent en fondu (`transition={motion.imageFade}`). Les tailles d'icônes passent par le token `iconSize`.
    - Les champs ont une bordure de 2 pt toujours présente, qui passe au vert quand le champ est actif : la mise en page ne bouge pas. Sur le web, le contour du navigateur est supprimé pour éviter le double cadre.
  - **Contraste sur blanc** : noir 18,9:1, texte secondaire 5,0:1, vert 6,1:1, rouge 5,6:1. Le gris `#8E8E93` (3,3:1) est réservé aux placeholders et aux icônes.
  - **Pages de mise en valeur** (`app/intro.tsx`, décision du 01/12/2026) : **première page de l'app**, avant l'écran d'entrée, tant que l'appareil ne les a pas vues (`introSeen` du store ; elles reviennent après « Supprimer mon compte et mes données »). Trois pages à faire défiler, avec « Passer », des points de pagination animés et « Suivant », puis « Commencer » (→ `welcome`). Le fond glisse du sauge au crème puis au vert pâle pendant le défilement (`colors.intro*`), et le texte bouge en léger décalage (parallaxe). Chaque page a une **scène animée en Reanimated 4** (`components/intro/IntroScenes.tsx`, une frise de temps en boucle par scène, `timeline.ts`), jouée seulement quand la page est à l'écran et figée sur une image si « Réduire les animations » est activé :
    - « Des Pet Sitters de confiance, près de chez vous » : sur un plan, trois Pet Sitters (portraits) tombent en pins avec un léger rebond, autour du point bleu de l'Owner qui pulse, puis « Identité vérifiée » et une note flottante ;
    - « Le juste prix, fixé ensemble » : « Votre offre 120 € » et la contre-proposition 140 € glissent l'une vers l'autre, puis la pilule noire « Accord · 130 € » apparaît et des pièces Paw Points s'envolent ;
    - « Des nouvelles à chaque étape » : la photo du golden retriever en léger zoom, la carte « Première nuit » qui monte, des cœurs qui s'envolent et « +10 Paw Points ».
    - Chaque scène est indépendante : une animation Lottie (serveur MCP LottieFiles dans `.mcp.json`, à connecter avec `/mcp`) pourra la remplacer sans toucher aux pages.
  - **Fin de l'inscription** : le premier animal créé pendant l'inscription s'ouvre au-dessus de l'onglet Profil (`pet/new.tsx`), pour que « Retour » et la barre d'onglets mènent au profil de l'Owner et non plus au choix du rôle.
  - **Écran d'entrée** (`app/welcome.tsx`), reproduit de la maquette du fondateur du 27/11/2026 : fond sauge `colors.welcomeBackground`, **logo complet en vert** (`assets/images/logo-welcome.png`, version du 28/11/2026 tirée du logo officiel : maison, cheminée, arc et « 4Pets » en vert forêt `#3C5D47`, intérieur de la maison transparent (couleur du fond), patte et « Go » en blanc, petits traits orange au-dessus du toit droit, comme sur la maquette), slogan sur deux lignes, puis un grand arc symétrique (sans photo d'animal depuis le 28/11/2026), en dégradé du blanc `colors.background` vers le sauge du fond en bas de l'écran (`expo-linear-gradient`), qui porte, comme sur la maquette, un bouton principal noir **« Se connecter »** centré (76 % de la largeur, → `app/auth/sign-in.tsx`) et, en dessous, le lien **« Créer un compte »** (→ choix du rôle, `testID="welcome-start"`). Écran de connexion : « Se connecter avec Apple » (iOS uniquement, `expo-apple-authentication` → `signInWithIdToken`) et code à 6 chiffres envoyé par e-mail (`signInWithOtp` → `verifyOtp`), via `src/lib/supabase.ts`. Seules les valeurs publiques sont dans l'app (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, voir `.env.example`) ; tant qu'elles manquent, l'écran affiche un message clair au lieu d'échouer en silence.
  - **Passe de design du 28/11/2026** (toujours valable sous la v5) :
    - **Cartes Missions** : nom de l'animal et service, dates avec icône, puis un filet et la ligne « Avec Inès » (photo du Pet Sitter, identifiant de mission) avec le prix convenu à droite.
    - **Libellés** : jamais en capitales (« Prénom », « En négociation », « Identifiant de mission »). Variante `label` sans espacement. Les `Badge` sont toujours en gras, en petite pilule.
    - **Négociation** (`ThreadCard`) : le prix actuel en grand (`displayM`), puis « Proposé par … · il reste … ». L'historique est replié derrière « Voir l'historique (n) ».
    - **Profil de l'animal** (corrections du fondateur du 30/11/2026) :
      - En-tête : **+** (ajouter des photos : appareil photo ou photothèque), icône **Partager** (feuille avec l'identifiant), puis le **crayon** (modifier). Il n'y a plus de bouton « Partager le profil » ni « Ajouter des photos » dans la page.
      - Contenu, de haut en bas : la carte « étapes à compléter », puis la photo et les statistiques (photo non modifiable ici). Viennent ensuite le nom, la race et la description si elle existe (lecture seule).
      - Plus aucune section en onglets : un petit bouton en pilule **« À propos »** (icône « i », aligné à gauche, environ un quart de la largeur) (Présentation, personnalité, routine et soins) ouvre `app/pet/[id]/about.tsx`. Cette page regroupe tout sur l'animal en lecture (description, puis les 4 blocs `PetInfoSection`, chacun avec « Modifier »). La saisie se fait toujours depuis le crayon.
      - Enfin la galerie, toujours visible, en carrés identiques, 3 par ligne (4 sur grand écran). La taille vient de la largeur mesurée de la grille (`onLayout`), pas de celle de la fenêtre, pour rester centrée bord à bord. Il n'y a pas de lien « Sélectionner » : un **appui long sur une photo** lance la sélection, comme dans Photos sur iOS. Chaque photo porte alors une coche, et une barre apparaît en bas avec « Annuler » et **« Supprimer (n) »**, qui demande une confirmation.
      - **Écran de modification** (crayon) : en haut, la photo de profil avec « Ajouter / Changer la photo de profil » (une photo carrée enregistrée tout de suite, qui rejoint la galerie). En dessous, « Description (facultative) », 150 caractères au plus. Puis les sections Présentation, Personnalité, Routine et **Soins**.
    - **Pet Sitters de démonstration** : portraits réels sous licence Unsplash (`assets/images/sitters`, `DEMO_SITTER_PHOTOS`, crédits dans `CREDITS.md`), retirés avec les données de démo en phase 2.
    - **Pas d'emoji dans l'interface** (sauf le 👋 de l'Accueil) : seulement des icônes Feather ou MCI.
  - Toutes les variantes sont dans `palette` (`src/theme/tokens.ts`). Les écrans n'utilisent que `colors.*`, et aucune couleur n'est écrite en dur ailleurs.
  - **Badges de niveau et de confiance** : écrits avec une majuscule initiale (« Expert », « Identité vérifiée »), jamais en capitales, **en gras**, en charbon (variante `badge`). Les étoiles d'avis sont **pleines**, en jaune (`colors.accent`).
  - **Niveaux** : chaque niveau a son emblème, une patte numérotée de 1 à 5 (`assets/images/levels/*.png`, composant `LevelIcon`, au moins 24 px pour que le chiffre reste lisible). **Unité Paw Points** : la pièce `assets/images/paw-coin.png` (composant `PawCoin`). On n'utilise plus d'icône de patte générique pour les Paw Points.
  - **Commission** : elle n'apparaît pas sur le profil du Pet Sitter. Elle n'est expliquée que dans la feuille d'information des niveaux (bouton « i » sous les 5 pattes, `LevelsInfoSheet`), avec des valeurs lues dans `pricing/config.ts`.
  - **Skin Owner Club** : couronne `mci:crown` pleine en jaune `colors.accent`, sur le cercle de la photo de l'Owner, à environ 20° dans le sens horaire et inclinée de 20° (`OwnerAvatar`, calcul dans `features/owners/crown.ts`). En phase 1, un interrupteur « Mode démo », visible seulement en développement dans l'onglet Profil, simule l'abonnement. Le vrai achat arrive avec Superwall en phase 3.
  - Photos de profil parfaitement circulaires, pour les utilisateurs comme pour les animaux. Les photos de la galerie restent carrées.
  - **Logo officiel** (fourni le 24/11/2026) : maison et patte en terracotta, « 4Pets » en charbon, « Go » en sauge, sur fond ivoire. Il sert d'icône d'app, de splash, de favicon et d'icône Android, avec le fond en Warm Ivory. Dans l'app, il passe par le composant `Logo` (`logo-mark.png`).
- **Profil Pet Sitter** : en haut, prénom, âge, ville et distance, puis **4 tuiles compactes** (`KeyTiles`, environ 10 % de l'écran, icône et valeur courte, sans libellé) : logement (icône maison ou immeuble, avec la surface), extérieur, enfants, animaux au foyer. Pour un Pet Sitter sans garde : rayon, expérience, missions, nombre de chiens. Juste après les tuiles, la **fenêtre des avis** (`ReviewsWindow`, décision du 01/12/2026) : note moyenne, les 5 avis les plus récents en bandeau horizontal (auteur, mois, étoiles, commentaire), puis « Voir tous les avis (n) », qui ouvre une feuille avec tous les avis écrits. La liste vient de `sitterReviews` (`features/reviews/sitterReviews.ts`, testé) : vos avis publiés après une mission (`isReviewPublished` : les deux parties ont évalué, ou 14 jours après la fin), puis les 10 avis de démo générés de façon déterministe. En haut à droite, un **cœur favori** et la bulle de message ; le bouton « Ajouter à ma sélection » a été retiré (on sélectionne plusieurs Pet Sitters dans la vue liste de la Recherche). Ensuite la présentation, puis les services. **Aucun tarif sur le profil ni sur les cartes de la liste** : le prix se négocie dans la demande. Seule exception, la fiche de la carte de recherche montre le **prix moyen** des dernières gardes (décision du 30/11/2026).
- **Prix minimum** : pour chaque animal, `MIN_DAILY_PRICE[pays][gabarit]`, où le gabarit vient du **poids, obligatoire pour un chien** (règle appliquée dans l'app et par la contrainte `pets_dog_weight_required`). Le repli sur `breeds.typical_size` ne sert que de filet de sécurité. **Ne jamais indiquer à l'Owner que le poids influence le prix**. Dans la demande et les contre-propositions, afficher seulement « Prix minimum : X € », sans explication (aucune catégorie, aucune mention du tarif près du champ Poids), pour éviter les sous-déclarations. Le minimum de la demande est la somme sur tous les animaux, multipliée par le nombre de jours. L'Owner ne peut jamais proposer moins, et aucune contre-proposition ne peut descendre sous ce montant. La règle est appliquée dans l'app (`floorFor`) **et** sur le serveur (`private.request_floor_cents`).
- **Visibilité** (décision du 25/11/2026) : le profil de l'animal et sa galerie sont **publics pour les membres connectés** (comme Instagram). Il n'y a plus de réglage de confidentialité. **Données sensibles** : photos de mission (chat, rapports, First Night Update) et `pet_care`, visibles seulement par l'Owner et le Pet Sitter d'une mission confirmée, pendant la mission.
- **Cycle de mission et paiement** (règles du fondateur du 25/11/2026, détail dans PRD §3.7) :
  - `confirm_mission` (stand-in du paiement Stripe jusqu'à la phase 3) génère un code de remise que seul l'Owner voit (`get_dropoff_code`).
  - Le Pet Sitter saisit ce code (`enter_dropoff_code`) : la mission passe `in_progress` et sa part est **retenue** dans `wallet_entries`.
  - Le Pet Sitter génère à tout moment le code de fin (`generate_pickup_code`, avec le motif `early_owner` ou `early_sitter` avant le dernier jour). L'Owner le saisit dans le chat (`enter_pickup_code`) : la mission se règle (prorata si le Pet Sitter se désiste, aucun remboursement si l'Owner vient plus tôt), la part devient **disponible**, les Paw Points sont crédités, puis `request_payout`.
  - **Annulation avant la remise** (`cancel_mission`) : remboursement de 100 % au-delà de 14 jours, 75 % de 3 à 14 jours, 50 % de 24 à 72 h, 0 % sous 24 h. Si le Pet Sitter annule, remboursement de 100 %. Le Pet Sitter peut renoncer aux frais (`waive_cancellation_fee`), mais **les 5 % de 4PetsGo restent facturés à l'Owner** : ils ne sont jamais remboursés quand l'Owner annule. Si le Pet Sitter se désiste en cours de mission, les 5 % de frais de l'Owner sont remboursés en totalité. La règle existe en miroir côté client dans `features/booking/cancellation.ts`.
  - **Chat** : texte et fichiers (`mission-files` : images, PDF, Word, texte ; 20 Mo maximum ; chemin `{mission_id}/…`). **Messages immuables** : ni modification ni suppression, garanti par la RLS (aucune policy update/delete) et par le trigger `messages_immutable`. Seul le serveur peut y toucher. Les fichiers non plus ne sont jamais supprimables par les utilisateurs.
  - **Écran du chat** (`app/mission/[id].tsx`) : mise en page inspirée de WhatsApp, avec les couleurs 4PetsGo. Bulles à droite pour soi (`bubbleOwn`), à gauche pour l'autre (`bubbleOther`), heure et double coche, puces système centrées, pièce jointe et appareil photo dans la barre de saisie, bouton « Codes » dans l'en-tête (code de remise avec avertissement). La **carte First Night Update** n'apparaît **qu'après la remise de l'animal**, c'est-à-dire une fois le code de remise saisi par le Pet Sitter (`enterDropoffCode` côté app, `submit_first_night_update` côté serveur, qui exige le statut `in_progress`). Elle affiche « En attente » avant la réponse. Après la réponse, son bord passe au vert et elle montre une **coche verte et la récompense en Paw Points dans le coin supérieur droit**. Récompense (règle du fondateur du 25/11/2026, valeurs ⚠️ indicatives) : base de 5, ou de 8 si le commentaire compte **plus de 15 mots**, plus 1 par question répondue, soit **7 ou 10 Paw Points** (`firstNightReward`, et la même règle en SQL). Le formulaire affiche un compteur incitatif : « Écrivez plus de 15 mots pour gagner 10 Paw Points au lieu de 7 ». En phase 1 et 2, le chat est local (bouton « Confirmer la mission » sur la demande verrouillée). En développement, un sélecteur « Mode démo · Vue Owner / Pet Sitter » affiche la même conversation des deux côtés. Côté Pet Sitter, la feuille « Codes » sert à saisir le code de remise, puis à générer le code de fin de mission (avec un motif obligatoire avant le dernier jour). Côté Owner, elle sert à saisir ce code de fin (`MissionCodes`). Il sera branché sur `public.messages` et `mission-files`.
  - **Avis bilatéraux** (`submit_review`) : possibles seulement après une mission `completed`, un par partie, avec **4 critères notés de 1 à 5** : Owner → Pet Sitter (soins, communication, ponctualité, expérience générale) et Pet Sitter → Owner (ponctualité, communication, respect des accords, organisation de la remise et de la récupération). Ils sont **masqués à l'autre partie** jusqu'à ce que les deux aient évalué, ou 14 jours après la fin (`private.review_is_published`, tâche quotidienne `publish_due_reviews`). Une fois publiés, les membres connectés peuvent les lire. La note du Pet Sitter est la moyenne des avis publiés des Owners. Aucune modification, aucune suppression, aucune suspension automatique.
  - **Photos toutes les 48 h** : le créneau k tombe à remise + k × 48 h (tant que c'est avant la fin du séjour). Il est validé par **une** photo du Pet Sitter envoyée dans sa fenêtre (jusqu'à 6 h après l'échéance), et une même photo ne compte jamais pour deux créneaux. Le rappel s'affiche 12 h avant l'échéance. Côté app : `photoSchedule` et le bandeau `PhotoReminderBanner` sous l'en-tête du chat (J2, J4, J6, puis bouton « Envoyer » pour le Pet Sitter, et « Prochaine photo de … » pour l'Owner). Côté serveur : `private.photo_reminders_due()`, exécuté toutes les heures, poste les événements `photo_due` et `photo_late`. En développement, le bouton « +24 h » de la barre de démo avance l'horloge du chat.
  - **Écran d'avis** : quand la mission est terminée, la carte `ReviewCard` apparaît dans le chat (« Donner mon avis » → 4 critères en étoiles et un commentaire). Elle affiche ensuite « Votre avis est enregistré… », puis « Avis publiés » une fois que les deux parties ont évalué.
  - Les codes vivent dans `mission_codes`, sans aucune policy (accès uniquement par RPC), avec 5 essais maximum. Ils n'apparaissent jamais dans les messages ni dans les notifications.
- **Noms d'utilisateur** (décisions du 30/11 et du 01/12/2026, `features/owners/handle.ts`, testé) :
  - Chaque membre reçoit son nom d'utilisateur à la création du compte : son prénom sans accents ni signes, avec une majuscule, suivi de deux chiffres, par exemple `Julie41`. **C'est le nom affiché sur son Profil** (le prénom ne sert plus qu'au « Bonjour Julie 👋 »). Dans l'interface, on dit « Nom d'utilisateur » (« Nome de utilizador »), jamais « identifiant ».
  - Il est **unique sans tenir compte des majuscules** (`julie41` = `Julie41`) et **ne change jamais**. Le serveur le garantit (`supabase/migrations/20261201090000_usernames.sql`, testé par `70_usernames.sql`) : il le génère lui-même à l'inscription (une valeur envoyée par l'app est ignorée) avec deux chiffres au hasard, puis trois, puis quatre si le prénom est très courant ; index unique sur `lower(handle)` ; verrou par prénom contre les inscriptions simultanées ; le trigger refuse toute modification (`HANDLE_IMMUTABLE`). En local, `uniqueHandle` applique la même règle en évitant les noms déjà connus (Pet Sitters de démo et profils de l'appareil). La migration v7 du store met une majuscule aux noms existants.
  - Chaque animal a le nom `@Pistache.Julie41`, qui **n'apparaît qu'au moment de partager** son profil : feuille « Partager le profil », avec le partage du système et « Copier le nom d'utilisateur ».
  - La recherche par nom d'utilisateur de l'Accueil ignore les majuscules, les accents et « @ ».
- **Langues** (décision du 01/12/2026, remplace « tout en français ») : **français** et **portugais (Portugal)**, au choix dans **Réglages › Langue** (`language` du store). Sans choix, l'app suit la langue de l'appareil (portugais → portugais, sinon français). La traduction se fait **à l'affichage** (`src/i18n`, testé) :
  - le français reste la clé : `Text` (enfants), `Tappable` (accessibilité), `Input`, `SearchField`, la barre du chat et les titres des onglets traduisent eux-mêmes leurs textes. Les écrans n'ont donc rien à faire, sauf pour un texte qui ne passe pas par ces composants (`tr(texte, currentLanguage())`, par exemple le message de partage) ;
  - les phrases construites avec des valeurs sont des modèles « {0} » ; dans la traduction, « {n?a:b} » choisit selon un suffixe de pluriel français non vide, « {n|un|plusieurs} » selon le nombre ; un mot en gras imbriqué devient {0} pour traduire la phrase entière ;
  - les dates françaises (« mar. 1 déc. », « novembre 2026 ») sont converties ;
  - les contenus écrits par les membres (chat, présentations, avis) restent tels quels (`Text raw`), comme les prénoms, villes, noms de niveaux et de services en anglais ;
  - `node scripts/i18n-extract.mjs` liste tous les textes de l'interface pour vérifier qu'aucun ne manque.
- **Pays et monnaie** (décision du 29/11/2026) : le pays de départ vient de la **région des réglages du système** (`expo-localization`, `src/lib/deviceRegion.ts`, règle pure `features/locale/region.ts`) : CH ou LI → Suisse et **CHF**, toute autre région → France et **EUR**. La région ne demande aucune autorisation (la géolocalisation n'est demandée que sur la carte de Recherche). Le pays de l'appareil apparaît en premier dans le choix de la ville, et il fixe la monnaie tant qu'aucune ville n'est choisie. Ensuite, la ville choisie fait foi (prix minimums et monnaie du pays).
- **Argent en centimes entiers** (`number` en centimes), arrondi au centime à chaque étape. Devise : EUR pour la France, CHF pour la Suisse, selon le pays de l'Owner.
- **La logique métier est pure et testée** (pricing, négociation, classement). Les écrans ne font qu'appeler ces fonctions. En phase 2, le verrouillage et les règles de négociation seront ré-implémentés **côté serveur** (fonction Postgres transactionnelle et RLS), et les fonctions TypeScript serviront à l'affichage.
- **Configuration tarifaire** dans `src/features/pricing/config.ts` : elle deviendra une table `pricing_config` en phase 2.
- **Bibliothèque de races** dans `src/features/pets/breeds.ts`, avec un champ `image`. Elle deviendra une table `breeds` et un bucket Storage administrable en phase 2. Tant qu'aucune photo studio sous licence n'est disponible, une image générique chien ou chat sur fond blanc est utilisée.
- **Sélecteurs de test** : chaque élément interactif clé porte un `testID` (devient `data-testid` sur le web). Argent et Playwright s'appuient dessus.
- **Feuilles modales** : utiliser `Sheet`, `ActionSheet` ou `ConfirmSheet` (basées sur `Modal`), jamais `Alert.alert` avec des boutons (sans effet sur le web).
- **Aperçu web pour le fondateur** : `EXPO_PUBLIC_DEMO=1 npx expo export -p web --output-dir <dist>`, puis `python3 scripts/web-preview.py <dist> <out>`, qui rend les chemins relatifs (dossier `_expo` renommé `bundle`). Le résultat est publié sur la page claude.ai privée https://claude.ai/artifact/UWNaxt4YS9p2F7J7PVoeAp. `DEMO_MODE` (`src/config/demo.ts`) garde les outils de démo dans ce build de production.
- **Mode démo** (phase 1 uniquement) : sur l'écran d'une demande, un panneau « Répondre en tant que Pet Sitter » simule les réponses des Pet Sitters de démonstration. Il sera retiré en phase 2.
- **Interprétations encore à valider** (voir PRD §9) :
  - les frais Owner et la commission s'appliquent aussi aux frais kilométriques du Dog Walking ;
  - le prix minimum des Home Visits est compté par jour ;
  - la simulation Owner Club applique −10 % sur le prix du service, puis les frais Owner de 5 % ;
  - un seul tarif journalier par gabarit est saisi pour la garde et les visites ;
  - les prix suisses validés résultent de deux arrondis successifs aux 10 centimes (voir le test dans `pricing.test.ts`).

## Environnement

- Les sessions cloud Claude Code tournent sous Linux : ni Xcode, ni simulateur. On y teste avec Expo Web + Playwright (Chromium préinstallé).
- `api.expo.dev` et `docs.expo.dev` peuvent être bloqués par le proxy : utiliser `EXPO_OFFLINE=1` pour `expo install` et `expo start`.
