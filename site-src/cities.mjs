/**
 * City pages of 4petsgo.com (founder's request, 06/12/2026: rank on « pet sitter <ville> » searches). French only:
 * the first markets are France and the Geneva area (every country is open since 30/12/2026). Each page has its own text (no copy-paste between cities, which
 * search engines punish). Facts kept general and true; no claim about how many Pet Sitters are already there, no
 * dog rules of a given park. Prices: the lowest minimum per day of the country (cat), never by size or weight
 * (CLAUDE.md: never tell the Owner that weight changes the price).
 *
 * Fields: slug, name, country (FR | CH), area (department or canton, for the title), intro (2 paragraphs), places
 * (neighbourhoods and towns around), walks (where walks happen), local (one paragraph on life with a pet there),
 * faq (city questions), near (slugs of nearby city pages).
 */
export const CITIES = [
  {
    slug: 'geneve',
    name: 'Genève',
    country: 'CH',
    area: 'Genève',
    intro: [
      "À Genève, beaucoup de propriétaires d'animaux travaillent tard, voyagent souvent et n'ont pas de famille à côté pour garder le chien ou nourrir le chat. 4PetsGo met en relation les Genevois avec des Pet Sitters de la région, qui gardent votre animal chez eux, passent le voir chez vous ou le promènent.",
      "Le prix se fixe ensemble dans l'application, en francs suisses, et votre paiement est conservé par notre prestataire de paiement, Stripe, puis versé au Pet Sitter à la fin de la mission. Vous recevez des nouvelles dès la première nuit, puis des photos régulières pendant tout le séjour.",
    ],
    places: ['Plainpalais', 'Eaux-Vives', 'Champel', 'Pâquis', 'Carouge', 'Lancy', 'Meyrin', 'Vernier', 'Onex', 'Thônex', 'Chêne-Bourg', 'Versoix'],
    walks:
      "Les quais du lac et les bords du Rhône et de l'Arve se prêtent aux promenades en ville ; pour de plus longues sorties, la campagne genevoise et le pied du Salève, juste de l'autre côté de la frontière, ne sont jamais loin.",
    local:
      "Genève est une ville de frontaliers : beaucoup de Pet Sitters vivent côté français, à Saint-Julien, Annemasse ou dans le Genevois, et gardent volontiers des animaux genevois. Avec 4PetsGo, chacun travaille dans sa monnaie et le paiement passe par la plateforme.",
    faq: [
      ["Combien coûte un pet sitter à Genève ?", "Le prix se négocie entre vous et le Pet Sitter dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Les frais de service 4PetsGo (10 %) s'ajoutent au prix convenu, sans autre surprise."],
      ["Un Pet Sitter français peut-il garder mon animal genevois ?", "Oui. 4PetsGo est ouvert dans toute l'Europe, de part et d'autre de la frontière. Un Pet Sitter de Saint-Julien ou d'Annemasse peut garder votre animal ; chacun est payé dans sa monnaie par la plateforme."],
    ],
    near: ['saint-julien-en-genevois', 'annemasse', 'annecy', 'thonon-les-bains'],
  },
  {
    slug: 'annecy',
    name: 'Annecy',
    country: 'FR',
    area: 'Haute-Savoie',
    intro: [
      "Entre le lac et les montagnes, Annecy est une ville où l'on vit dehors avec son chien. Quand vous partez en vacances, en déplacement ou pour un week-end au ski, 4PetsGo vous aide à trouver un Pet Sitter près de chez vous, à Annecy ou dans les communes autour du lac.",
      "Garde chez le Pet Sitter, visite à domicile pour votre chat ou promenade de votre chien : vous choisissez le service, proposez votre prix et échangez avec le Pet Sitter dans l'application, sans jamais donner votre numéro.",
    ],
    places: ['Annecy-le-Vieux', 'Seynod', 'Cran-Gevrier', 'Meythet', 'Pringy', 'Sevrier', 'Talloires', 'Argonay', 'Épagny Metz-Tessy', 'Poisy'],
    walks:
      "Les bords du lac, la piste qui longe la rive ouest et les sentiers du Semnoz offrent de quoi dépenser l'énergie de votre chien en toute saison ; le Pet Sitter adapte la balade à son âge et à son rythme.",
    local:
      "L'été, Annecy accueille beaucoup de visiteurs et les pensions affichent vite complet : réservez votre Pet Sitter tôt pour les vacances scolaires. Avec un Pet Sitter, votre animal garde un cadre calme et une seule personne s'occupe de lui.",
    faq: [
      ["Combien coûte un pet sitter à Annecy ?", "Vous proposez votre prix dans la demande et le Pet Sitter accepte ou fait une contre-proposition, à partir de {{minPrice}} par jour et par animal. S'ajoutent seulement les frais de service 4PetsGo de 10 %."],
      ["Puis-je trouver un Pet Sitter pour un week-end seulement ?", "Oui : une garde peut durer une seule nuit ou plusieurs semaines. Pour un chat, une visite à domicile par jour suffit souvent pendant un week-end."],
    ],
    near: ['geneve', 'saint-julien-en-genevois', 'annemasse', 'lyon'],
  },
  {
    slug: 'saint-julien-en-genevois',
    name: 'Saint-Julien-en-Genevois',
    country: 'FR',
    area: 'Haute-Savoie',
    intro: [
      "À Saint-Julien-en-Genevois et dans les villages autour, beaucoup de familles travaillent à Genève et rentrent tard. 4PetsGo vous permet de trouver un Pet Sitter du Genevois pour garder votre chien pendant vos vacances, passer voir votre chat ou sortir votre chien pendant la journée.",
      "Tout se passe dans l'application : la demande, le prix fixé ensemble, le paiement sécurisé et le chat avec le Pet Sitter. Votre adresse n'est jamais affichée publiquement.",
    ],
    places: ['Viry', 'Archamps', 'Neydens', 'Feigères', 'Beaumont', 'Collonges-sous-Salève', 'Présilly', 'Valleiry', 'Vulbens', 'Bossey'],
    walks:
      "Le Salève est à deux pas pour les chiens qui aiment marcher, et les chemins de campagne entre les villages du Genevois permettent des promenades tranquilles, loin de la circulation.",
    local:
      "Ici, la frontière se traverse tous les jours : vous pouvez faire garder votre animal par un Pet Sitter de Saint-Julien, de Viry ou même de Genève. La visite à domicile est pratique pour les chats qui préfèrent rester chez eux.",
    faq: [
      ["Combien coûte un pet sitter à Saint-Julien-en-Genevois ?", "Le prix est libre et se fixe dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Les frais de service 4PetsGo sont de 10 % du prix convenu."],
      ["Le Pet Sitter peut-il passer chaque jour voir mon chat ?", "Oui, c'est la visite à domicile : le Pet Sitter vient chez vous nourrir votre chat, changer la litière et jouer avec lui. Il commence et termine la mission dans l'application et vous confirmez."],
    ],
    near: ['viry', 'valleiry', 'collonges-sous-saleve', 'neydens', 'vulbens', 'geneve', 'annemasse', 'annecy'],
  },
  {
    slug: 'annemasse',
    name: 'Annemasse',
    country: 'FR',
    area: 'Haute-Savoie',
    intro: [
      "Annemasse vit au rythme de Genève, à quelques minutes en Léman Express. Pour un voyage, des horaires chargés ou un séjour à l'hôpital, 4PetsGo vous met en relation avec des Pet Sitters de l'agglomération qui prennent soin de votre chien ou de votre chat.",
      "Chaque Pet Sitter a un profil avec ses avis, son logement et son expérience. Vous envoyez une seule demande à plusieurs d'entre eux et choisissez la meilleure réponse.",
    ],
    places: ['Ambilly', 'Gaillard', 'Ville-la-Grand', 'Vétraz-Monthoux', 'Étrembières', 'Reignier', 'Bonne', 'Cranves-Sales', 'Juvigny', 'Lucinges'],
    walks:
      "La voie verte du Grand Genève, les bords de l'Arve et les chemins vers les Voirons permettent des promenades variées, du petit tour de quartier à la vraie randonnée.",
    local:
      "Dans une agglomération où l'on bouge beaucoup, la promenade quotidienne est un vrai service : le Pet Sitter sort votre chien une ou plusieurs fois par jour et vous envoie un Walk Update avec une photo pendant la balade.",
    faq: [
      ["Combien coûte un pet sitter à Annemasse ?", "Vous proposez un prix et le Pet Sitter répond, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite ; pour une promenade, les frais de trajet sont calculés au kilomètre. S'ajoutent les frais de service 4PetsGo de 10 %."],
      ["Comment savoir comment se passe la promenade ?", "Pendant chaque promenade, le Pet Sitter envoie un Walk Update : une photo, la durée, l'humeur de votre chien et ses besoins. Vous le recevez tout de suite dans l'application."],
    ],
    near: ['gaillard', 'geneve', 'saint-julien-en-genevois', 'thonon-les-bains', 'annecy'],
  },
  {
    slug: 'thonon-les-bains',
    name: 'Thonon-les-Bains',
    country: 'FR',
    area: 'Haute-Savoie',
    intro: [
      "Au bord du Léman, Thonon-les-Bains et le Chablais comptent beaucoup de propriétaires de chiens et de chats. 4PetsGo vous aide à trouver un Pet Sitter près de chez vous pour une garde pendant vos vacances, des visites à domicile ou des promenades.",
      "Vous gardez la main sur tout : le prix est fixé ensemble, le paiement n'est versé au Pet Sitter qu'une fois la mission terminée, et vous suivez le séjour grâce aux photos et au First Night Update.",
    ],
    places: ['Évian-les-Bains', 'Publier', 'Anthy-sur-Léman', 'Sciez', 'Allinges', 'Margencel', 'Marin', 'Douvaine', 'Perrignier', 'Armoy'],
    walks:
      "Les quais du port de Rives, les sentiers au bord du lac et les premières pentes du Chablais offrent de belles balades, à adapter à la saison et à votre chien.",
    local:
      "Entre l'été au bord du lac et l'hiver en montagne, les départs sont nombreux dans le Chablais. Un Pet Sitter local évite à votre animal le stress du transport et d'un lieu inconnu plein d'autres animaux.",
    faq: [
      ["Combien coûte un pet sitter à Thonon-les-Bains ?", "Le prix se fixe dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Les frais de service 4PetsGo (10 %) s'ajoutent au prix convenu."],
      ["Que se passe-t-il si le Pet Sitter annule ?", "Si le Pet Sitter annule, vous êtes remboursé intégralement, frais de service compris, et vous pouvez envoyer une nouvelle demande à d'autres Pet Sitters."],
    ],
    near: ['annemasse', 'geneve', 'saint-julien-en-genevois', 'annecy'],
  },
  {
    slug: 'viry',
    name: 'Viry',
    country: 'FR',
    area: 'Haute-Savoie, 74580',
    intro: [
      "À Viry (74580) et dans ses hameaux, beaucoup de foyers ont un chien ou un chat, et beaucoup d'habitants travaillent à Genève avec de longues journées. 4PetsGo vous aide à trouver un Pet Sitter tout près de chez vous, à Viry ou dans les villages voisins du Genevois.",
      "Garde chez le Pet Sitter pendant vos vacances, visite à domicile pour votre chat ou promenade de votre chien en semaine : vous fixez le prix ensemble dans l'application et le Pet Sitter n'est payé qu'à la fin de la mission.",
    ],
    places: ['Valleiry', 'Vulbens', 'Chênex', 'Savigny', 'Jonzier-Épagny', 'Dingy-en-Vuache', 'Saint-Julien-en-Genevois', 'Feigères', 'Neydens'],
    walks:
      "Entre champs, bois et chemins agricoles, la campagne autour de Viry se prête aux longues promenades loin de la circulation, avec le Vuache et le Salève à l'horizon pour les chiens qui aiment marcher.",
    local:
      "Dans un village, il n'y a souvent ni pension ni service de garde à côté. Un Pet Sitter de Viry ou des communes voisines évite les longs trajets à votre animal, et la visite à domicile permet à votre chat de rester dans sa maison.",
    faq: [
      ["Combien coûte un pet sitter à Viry ?", "Le prix se fixe librement dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Seuls les frais de service 4PetsGo de 10 % s'ajoutent au prix convenu."],
      ["Le Pet Sitter peut-il venir dans un hameau de Viry ?", "Oui : vous indiquez le service et vos dates, et les Pet Sitters des environs reçoivent la demande. Pour une promenade, les frais de trajet sont calculés au kilomètre et affichés avant d'accepter."],
    ],
    near: ['valleiry', 'vulbens', 'saint-julien-en-genevois', 'neydens', 'geneve'],
  },
  {
    slug: 'valleiry',
    name: 'Valleiry',
    country: 'FR',
    area: 'Haute-Savoie, 74520',
    intro: [
      "Valleiry grandit vite et accueille beaucoup de jeunes familles, souvent avec un chien ou un chat. Quand vous partez en voyage ou que vos journées s'allongent, 4PetsGo vous met en relation avec des Pet Sitters de Valleiry et des villages autour.",
      "Vous envoyez une demande à plusieurs Pet Sitters, comparez leurs profils et leurs réponses, puis échangez dans le chat de la mission sans jamais partager votre numéro.",
    ],
    places: ['Viry', 'Vulbens', 'Chênex', 'Vers', 'Dingy-en-Vuache', 'Savigny', 'Jonzier-Épagny', 'Saint-Julien-en-Genevois'],
    walks:
      "Les chemins qui partent vers les champs et le pied du Vuache offrent de belles promenades en pleine nature, à adapter à la saison et à l'énergie de votre chien.",
    local:
      "Avec les enfants, l'école et le travail de l'autre côté de la frontière, les semaines sont chargées : un Pet Sitter qui sort votre chien en journée lui évite de rester seul trop longtemps, et vous recevez un Walk Update avec une photo pendant la balade.",
    faq: [
      ["Combien coûte un pet sitter à Valleiry ?", "Vous proposez un prix, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite, et le Pet Sitter accepte ou fait une contre-proposition. Les frais de service 4PetsGo sont de 10 %."],
      ["Puis-je faire promener mon chien tous les jours ?", "Oui : une demande de promenade peut porter sur une ou plusieurs sorties par jour. Pendant chaque promenade, le Pet Sitter vous envoie un Walk Update avec une photo et la durée."],
    ],
    near: ['viry', 'vulbens', 'saint-julien-en-genevois', 'neydens', 'geneve'],
  },
  {
    slug: 'collonges-sous-saleve',
    name: 'Collonges-sous-Salève',
    country: 'FR',
    area: 'Haute-Savoie, 74160',
    intro: [
      "Au pied du Salève, à la frontière de Genève, Collonges-sous-Salève est un village où l'on vit volontiers avec un chien. 4PetsGo vous aide à trouver un Pet Sitter à Collonges, à Bossey, à Archamps ou dans les communes autour pour garder, visiter ou promener votre animal.",
      "Le prix est fixé ensemble, votre paiement est conservé par notre prestataire de paiement, Stripe, puis versé au Pet Sitter à la fin de la mission, et vous suivez le séjour avec le First Night Update puis des photos régulières.",
    ],
    places: ['Bossey', 'Archamps', 'Saint-Julien-en-Genevois', 'Beaumont', 'Présilly', 'Neydens', 'Troinex', 'Veyrier'],
    walks:
      "Les sentiers du Salève commencent presque au bout de la rue : de quoi offrir à votre chien de vraies sorties en forêt, et des tours plus courts dans le village pour les jours de pluie.",
    local:
      "Si votre chien est habitué aux grandes balades, un Pet Sitter du coin garde son rythme pendant votre absence. Pour un chat, la visite à domicile lui laisse son jardin et ses habitudes.",
    faq: [
      ["Combien coûte un pet sitter à Collonges-sous-Salève ?", "Le prix est libre et se négocie dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Seuls les frais de service 4PetsGo de 10 % s'ajoutent."],
      ["Un Pet Sitter de Genève peut-il garder mon animal ?", "Oui. 4PetsGo est ouvert dans toute l'Europe, en France comme en Suisse. Chacun est payé dans sa monnaie par la plateforme."],
    ],
    near: ['saint-julien-en-genevois', 'neydens', 'geneve', 'annemasse', 'viry'],
  },
  {
    slug: 'neydens',
    name: 'Neydens',
    country: 'FR',
    area: 'Haute-Savoie, 74160',
    intro: [
      "Neydens, entre Saint-Julien-en-Genevois et le Salève, est une petite commune où beaucoup de familles ont un animal de compagnie. 4PetsGo vous met en relation avec des Pet Sitters de Neydens et des villages voisins pour la garde, les visites à domicile et les promenades.",
      "Chaque Pet Sitter a un profil avec son logement, son expérience et ses avis. Vous choisissez, fixez le prix ensemble et payez en ligne : l'argent n'est versé qu'à la fin de la mission.",
    ],
    places: ['Saint-Julien-en-Genevois', 'Feigères', 'Présilly', 'Beaumont', 'Archamps', 'Collonges-sous-Salève', 'Viry', 'Cruseilles'],
    walks:
      "Les chemins entre les hameaux et les premières pentes du Salève permettent des balades variées, du petit tour avant le travail à la longue promenade du week-end.",
    local:
      "Proche de l'autoroute et de Genève, Neydens est pratique pour les Pet Sitters qui travaillent dans la région : une visite rapide en fin de journée pour nourrir votre chat ou sortir votre chien est souvent possible.",
    faq: [
      ["Combien coûte un pet sitter à Neydens ?", "Vous proposez votre prix, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite, et vous trouvez un accord avec le Pet Sitter. Les frais de service 4PetsGo sont de 10 %."],
      ["Comment se passe la remise des clés pour une visite ?", "Vous vous mettez d'accord avec le Pet Sitter dans le chat de la mission. Pour une visite, le Pet Sitter commence et termine la mission dans l'application, et vous confirmez que tout s'est bien passé."],
    ],
    near: ['saint-julien-en-genevois', 'collonges-sous-saleve', 'viry', 'valleiry', 'annecy'],
  },
  {
    slug: 'vulbens',
    name: 'Vulbens',
    country: 'FR',
    area: 'Haute-Savoie, 74520',
    intro: [
      "Au pied du Vuache, Vulbens est un village tranquille où chiens et chats ont de l'espace. Quand vous vous absentez, 4PetsGo vous aide à trouver un Pet Sitter à Vulbens ou dans les communes voisines, sans devoir conduire votre animal loin de chez lui.",
      "Garde, visite à domicile ou promenade : vous choisissez le service, proposez votre prix et échangez avec le Pet Sitter dans l'application. Votre paiement est conservé par notre prestataire de paiement, Stripe, puis versé au Pet Sitter à la fin de la mission.",
    ],
    places: ['Valleiry', 'Viry', 'Chênex', 'Dingy-en-Vuache', 'Savigny', 'Chevrier', 'Jonzier-Épagny', 'Vers'],
    walks:
      "Les sentiers du Vuache et les chemins de campagne vers le Rhône offrent de belles promenades nature ; le Pet Sitter adapte la sortie à l'âge et à la forme de votre chien.",
    local:
      "Dans les petits villages, trouver quelqu'un de confiance pour garder son animal passe souvent par le bouche-à-oreille. 4PetsGo ajoute des profils vérifiables, des avis après chaque mission et un paiement sécurisé.",
    faq: [
      ["Combien coûte un pet sitter à Vulbens ?", "Le prix se fixe dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Les frais de service 4PetsGo (10 %) s'ajoutent au prix convenu."],
      ["Mon chat peut-il rester à la maison ?", "Oui, c'est la visite à domicile : le Pet Sitter passe chez vous une ou plusieurs fois par jour pour les repas, la litière et un moment de jeu."],
    ],
    near: ['valleiry', 'viry', 'saint-julien-en-genevois', 'neydens', 'geneve'],
  },
  {
    slug: 'gaillard',
    name: 'Gaillard',
    country: 'FR',
    area: 'Haute-Savoie, 74240',
    intro: [
      "Collée à Genève et à Annemasse, Gaillard est une commune où l'on passe la frontière tous les jours. 4PetsGo vous met en relation avec des Pet Sitters de Gaillard, d'Ambilly, d'Annemasse ou de Genève pour garder, visiter ou promener votre chien ou votre chat.",
      "Vous voyez le profil de chaque Pet Sitter, fixez le prix ensemble et payez en ligne. Vous suivez la mission dans un chat dédié, avec des photos et le First Night Update pour une garde.",
    ],
    places: ['Ambilly', 'Annemasse', 'Ville-la-Grand', 'Étrembières', 'Thônex', 'Chêne-Bourg', 'Moillesulaz', 'Vétraz-Monthoux'],
    walks:
      "Les bords du Foron et de l'Arve, et la voie verte du Grand Genève toute proche, permettent de belles promenades en ville comme vers la campagne genevoise.",
    local:
      "En appartement et avec des horaires de frontalier, un chien a besoin de sortir pendant la journée : un Pet Sitter de Gaillard peut le promener une ou plusieurs fois par jour pendant que vous travaillez.",
    faq: [
      ["Combien coûte un pet sitter à Gaillard ?", "Le prix est libre et se négocie avec le Pet Sitter, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Seuls les frais de service 4PetsGo de 10 % s'ajoutent."],
      ["Puis-je choisir un Pet Sitter côté suisse ?", "Oui. 4PetsGo est ouvert dans toute l'Europe, en France comme en Suisse : un Pet Sitter de Thônex ou de Chêne-Bourg peut garder votre animal, chacun payé dans sa monnaie."],
    ],
    near: ['annemasse', 'geneve', 'thonon-les-bains', 'saint-julien-en-genevois', 'annecy'],
  },
  {
    slug: 'paris',
    name: 'Paris',
    country: 'FR',
    area: 'Île-de-France',
    intro: [
      "À Paris, les appartements sont petits, les journées longues et les départs en week-end fréquents. 4PetsGo vous met en relation avec des Pet Sitters parisiens et de proche banlieue pour garder votre animal chez eux, passer chez vous ou promener votre chien.",
      "Vous voyez le profil de chaque Pet Sitter (logement, expérience, avis), vous négociez le prix et vous payez en ligne : l'argent n'est versé qu'à la fin de la mission.",
    ],
    places: ['Le Marais', 'Montmartre', 'Batignolles', 'Belleville', 'Bastille', 'Montparnasse', 'Passy', 'Bercy', 'Boulogne-Billancourt', 'Neuilly-sur-Seine', 'Vincennes', 'Levallois-Perret'],
    walks:
      "Les bois de Boulogne et de Vincennes, les berges de la Seine et le canal Saint-Martin sont les grands classiques des promenades parisiennes ; le Pet Sitter connaît les coins de son quartier où votre chien peut se dépenser.",
    local:
      "Pour un chat parisien qui ne quitte jamais l'appartement, la visite à domicile est souvent la meilleure solution : il garde ses habitudes et le Pet Sitter passe une ou plusieurs fois par jour.",
    faq: [
      ["Combien coûte un pet sitter à Paris ?", "Le prix est libre et se négocie avec le Pet Sitter, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Seuls les frais de service 4PetsGo de 10 % s'ajoutent."],
      ["Pension ou pet sitter à Paris : que choisir ?", "En pension, votre animal partage l'espace avec beaucoup d'autres. Chez un Pet Sitter, il est seul ou presque, dans un logement que vous voyez sur son profil, et vous recevez des nouvelles pendant tout le séjour."],
    ],
    near: ['lyon', 'bordeaux', 'toulouse', 'marseille'],
  },
  {
    slug: 'lyon',
    name: 'Lyon',
    country: 'FR',
    area: 'Rhône',
    intro: [
      "Que vous habitiez la Presqu'île, la Croix-Rousse ou Villeurbanne, 4PetsGo vous aide à trouver un Pet Sitter lyonnais pour votre chien ou votre chat : garde pendant vos vacances, visites à domicile ou promenades en semaine.",
      "Vous envoyez votre demande à plusieurs Pet Sitters, comparez leurs réponses et fixez le prix ensemble. Le chat de mission et les codes de remise rendent l'échange simple et sûr.",
    ],
    places: ['Presqu\'île', 'Croix-Rousse', 'Vieux Lyon', 'Part-Dieu', 'Confluence', 'Monplaisir', 'Gerland', 'Villeurbanne', 'Caluire-et-Cuire', 'Écully', 'Vénissieux', 'Oullins'],
    walks:
      "Les berges du Rhône et de la Saône offrent de longues promenades à plat en pleine ville, et les collines de Fourvière et de la Croix-Rousse donnent un peu de dénivelé aux chiens sportifs.",
    local:
      "À Lyon comme ailleurs, les pensions sont vite pleines pendant les vacances scolaires. En réservant un Pet Sitter à l'avance, vous choisissez la personne et le logement, et votre animal reste dans un environnement calme.",
    faq: [
      ["Combien coûte un pet sitter à Lyon ?", "Vous proposez votre prix, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite, et le Pet Sitter accepte ou fait une contre-proposition. Les frais de service 4PetsGo sont de 10 %."],
      ["Comment se passe la remise de mon chien ?", "Pour une garde, vous donnez au Pet Sitter un code de remise le jour où vous déposez votre chien ; à votre retour, il vous donne un code de fin. La mission et le paiement suivent ces deux étapes."],
    ],
    near: ['paris', 'annecy', 'marseille', 'toulouse'],
  },
  {
    slug: 'marseille',
    name: 'Marseille',
    country: 'FR',
    area: 'Bouches-du-Rhône',
    intro: [
      "Marseille et ses quartiers, du Vieux-Port aux calanques, comptent beaucoup d'amoureux des animaux. Avec 4PetsGo, trouvez un Pet Sitter marseillais pour garder votre chien ou votre chat pendant vos absences, passer chez vous ou sortir votre chien.",
      "Le prix se décide ensemble dans l'application, le paiement est sécurisé et versé au Pet Sitter seulement à la fin de la mission. Vos coordonnées restent privées.",
    ],
    places: ['Vieux-Port', 'Le Panier', 'Endoume', 'Vauban', 'Castellane', 'La Joliette', 'Les Chartreux', 'Mazargues', 'Saint-Barnabé', 'Aubagne', 'Allauch', 'Plan-de-Cuques'],
    walks:
      "La corniche, les grands parcs de la ville et les collines autour de Marseille offrent de nombreuses balades ; l'été, le Pet Sitter promène votre chien tôt le matin ou en fin de journée, à la fraîche.",
    local:
      "Avec la chaleur de l'été, un chien âgé ou un chat supportent mal les déplacements. Un Pet Sitter proche de chez vous limite le trajet et peut garder votre animal au calme, à l'ombre.",
    faq: [
      ["Combien coûte un pet sitter à Marseille ?", "Le prix est fixé ensemble dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Les frais de service 4PetsGo (10 %) s'ajoutent au prix convenu."],
      ["Le Pet Sitter peut-il donner un médicament à mon animal ?", "Oui : indiquez le traitement dans la fiche de soins de votre animal. Le Pet Sitter de la mission y a accès pendant la garde, avec les allergies et les consignes de santé."],
    ],
    near: ['lyon', 'toulouse', 'paris', 'bordeaux'],
  },
  {
    slug: 'toulouse',
    name: 'Toulouse',
    country: 'FR',
    area: 'Haute-Garonne',
    intro: [
      "Étudiants, familles, jeunes actifs : à Toulouse, beaucoup de propriétaires d'animaux cherchent une solution fiable quand ils s'absentent. 4PetsGo vous met en relation avec des Pet Sitters toulousains pour la garde, les visites à domicile et les promenades.",
      "Une seule demande peut partir à plusieurs Pet Sitters. Vous comparez les profils et les prix, puis vous suivez la mission dans le chat, avec le First Night Update dès le premier soir.",
    ],
    places: ['Capitole', 'Carmes', 'Saint-Cyprien', 'Les Minimes', 'Rangueil', 'Côte Pavée', 'Saint-Agne', 'Compans-Caffarelli', 'Blagnac', 'Colomiers', 'Balma', 'Ramonville-Saint-Agne'],
    walks:
      "Les berges de la Garonne et les chemins le long du canal du Midi sont parfaits pour de longues promenades à plat, et les parcs de la ville permettent une sortie plus courte entre deux rendez-vous.",
    local:
      "Pendant les vacances et les ponts, la demande de garde augmente fortement à Toulouse. Les Pet Sitters fixent leur agenda dans l'application : vous ne voyez que ceux qui sont disponibles à vos dates.",
    faq: [
      ["Combien coûte un pet sitter à Toulouse ?", "Le prix se négocie dans la demande, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite. Seuls les frais de service 4PetsGo de 10 % s'ajoutent."],
      ["Je suis étudiant : puis-je devenir Pet Sitter à Toulouse ?", "Oui, dès 18 ans. L'inscription est gratuite, sans abonnement ; une commission n'est prélevée que lorsque vous êtes payé, et elle baisse avec votre niveau."],
    ],
    near: ['bordeaux', 'marseille', 'lyon', 'paris'],
  },
  {
    slug: 'bordeaux',
    name: 'Bordeaux',
    country: 'FR',
    area: 'Gironde',
    intro: [
      "À Bordeaux, de la rive gauche à la Bastide, 4PetsGo vous aide à trouver un Pet Sitter de confiance pour votre animal : garde chez lui pendant vos vacances, visites chez vous pour votre chat ou promenades pour votre chien.",
      "Vous choisissez sur des profils complets, fixez le prix ensemble et payez en ligne. Le Pet Sitter n'est payé qu'une fois la mission terminée et vous laissez un avis à la fin.",
    ],
    places: ['Chartrons', 'Saint-Pierre', 'Saint-Michel', 'Bastide', 'Caudéran', 'Saint-Augustin', 'Nansouty', 'Bacalan', 'Mérignac', 'Pessac', 'Talence', 'Le Bouscat'],
    walks:
      "Les quais de la Garonne, le Parc bordelais et les grands espaces verts de la métropole offrent des promenades variées ; le Pet Sitter choisit l'itinéraire qui convient à votre chien.",
    local:
      "L'été, beaucoup de Bordelais partent vers l'océan. Si votre animal ne vous suit pas, un Pet Sitter de votre quartier peut le garder ou passer chez vous pendant votre absence.",
    faq: [
      ["Combien coûte un pet sitter à Bordeaux ?", "Vous proposez un prix, à partir de {{minPrice}} par jour et par animal pour une garde ou une visite, et vous trouvez un accord avec le Pet Sitter. Les frais de service 4PetsGo sont de 10 %."],
      ["Puis-je annuler une garde ?", "Oui, avant la remise de votre animal. Le prix vous est remboursé selon le délai : 100 % plus de 7 jours avant, puis 75 %, 50 % ou rien à l'approche de la date ; les frais de service 4PetsGo restent dus. Si c'est le Pet Sitter qui annule, vous êtes remboursé intégralement."],
    ],
    near: ['toulouse', 'paris', 'lyon', 'marseille'],
  },
];

/** Lowest minimum price per day and per pet of each country, in cents (France and Switzerland, src/features/locale/countries.ts). */
export const MIN_PRICE = { FR: { cents: 850, label: '8,50 €' }, CH: { cents: 2020, label: 'CHF 20.20' } };
