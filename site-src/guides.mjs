// Guides of the site (customer-voice study, plan and mock-up approved by the founder on 30/12/2026): one question per
// page, the answer in the first paragraph, French only. Every amount comes from the Conditions d'utilisation and the
// app's pricing; never a promise of earnings, never a price we cannot prove. Text of `answer` and `sections` is HTML
// written here (no member text).

export const GUIDES = [
  {
    slug: 'combien-ca-coute',
    kicker: 'Prix et paiement',
    title: 'Combien ça coûte, et quand je paie ?',
    short: 'Vous ne payez qu’une fois la garde acceptée : le prix fixé avec le Pet Sitter, plus 10 % de frais de service.',
    description: 'Prix d’une garde avec 4PetsGo : vous fixez le prix avec le Pet Sitter et ne payez qu’une fois la garde acceptée, plus 10 % de frais de service. Exemple chiffré et conditions d’annulation.',
    answer: 'Vous fixez le prix avec le Pet Sitter et <strong>vous ne payez qu’une fois qu’il a accepté</strong>. 4PetsGo ajoute <strong>10 % de frais de service</strong>. En France, une garde se trouve dès 8,50 € par jour.',
    sections: [
      { h: 'Exemple pour une garde à 100 €', html: '<div class="g-bill"><div class="g-row"><span>Prix fixé avec le Pet Sitter</span><span>100,00 €</span></div><div class="g-row"><span>Frais de service 4PetsGo (10 %)</span><span>+ 10,00 €</span></div><div class="g-row g-total"><span>Vous payez</span><span>110,00 €</span></div><div class="g-row"><span>Commission 4PetsGo (5 %, premier niveau)</span><span>− 5,00 €</span></div><div class="g-row g-sitter"><span>Le Pet Sitter reçoit</span><span>95,00 €</span></div></div><p class="g-note">4PetsGo garde 15 €, avant les frais bancaires. La commission baisse avec le niveau du Pet Sitter (1 % au niveau Master, 0 % avec 4PetsGo Plus). Avec l’Owner Club, vos frais de service passent à 2 %.</p>' },
      { h: 'Quand je paie', html: '<ol class="g-steps"><li><b>Vous envoyez votre demande</b>C’est gratuit, à un ou plusieurs Pet Sitters.</li><li><b>Le Pet Sitter accepte ou propose un prix</b>Rien n’est payé tant que vous n’êtes pas d’accord tous les deux.</li><li><b>Vous payez</b>Votre paiement est conservé par notre prestataire de paiement, Stripe, puis versé au Pet Sitter à la fin de la mission.</li><li><b>Fin de la garde</b>Avec le code de fin, le Pet Sitter est payé.</li></ol>' },
      { h: 'Si j’annule', html: '<table class="g-table"><tr><th>Vous annulez</th><th>Remboursé</th></tr><tr><td>Plus de 7 jours avant</td><td>100 %</td></tr><tr><td>De 7 à 3 jours avant</td><td>75 %</td></tr><tr><td>De 72 à 24 heures avant</td><td>50 %</td></tr><tr><td>Moins de 24 heures avant</td><td>0 %</td></tr><tr><td>Le Pet Sitter annule</td><td>100 %, frais compris</td></tr></table><p class="g-note">Quand c’est vous qui annulez, les frais de service ne sont pas remboursés.</p>' },
    ],
    faq: [
      ['Y a-t-il un prix minimum ?', 'Oui : chaque pays a un prix minimum juste par jour, selon l’animal. Le prix final se fixe avec le Pet Sitter, jamais en dessous.'],
      ['Le Pet Sitter voit-il ce que je paie ?', 'Non : il voit ce qu’il reçoit, commission déjà déduite. Seul le propriétaire voit les frais de service.'],
      ['Les visites et les promenades coûtent-elles plus cher ?', 'Le Pet Sitter se déplace : des frais de déplacement aller-retour, calculés par 4PetsGo selon la distance, s’ajoutent au prix. Rien pour une garde chez le Pet Sitter.'],
    ],
    next: ['premiere-fois', 'pet-sitter-annule'],
  },
  {
    slug: 'premiere-fois',
    kicker: 'La première fois',
    title: 'C’est la première fois que je le laisse',
    short: 'Rencontrez le Pet Sitter, essayez une nuit, recevez le bilan, puis confirmez la garde.',
    description: 'Laisser son chien ou son chat pour la première fois : rencontrez le Pet Sitter, faites une nuit d’essai, recevez le bilan et ne confirmez la garde qu’ensuite. Des nouvelles dès la première nuit.',
    answer: 'Pour une garde, <strong>demandez une nuit d’essai</strong> chez le Pet Sitter, de 2 à 14 jours avant. Le lendemain, il vous envoie le bilan de la nuit, et <strong>la garde ne devient définitive que lorsque vous confirmez</strong> que tout s’est bien passé.',
    sections: [
      { h: 'Avant : choisir et se parler', html: '<p>Chaque Pet Sitter a un profil avec son logement, les animaux qu’il accepte et les avis laissés après chaque mission. Vous échangez dans le chat de 4PetsGo, sans donner votre numéro.</p>' },
      { h: 'La nuit d’essai', html: '<ol class="g-steps"><li><b>Vous la demandez avec la garde</b>Vous choisissez la date et proposez son prix ; le Pet Sitter peut l’offrir.</li><li><b>Votre animal dort chez le Pet Sitter</b>Une nuit, de 2 à 14 jours avant la garde.</li><li><b>Le bilan de la nuit</b>Sommeil, repas, comportement et un mot du Pet Sitter.</li><li><b>Vous confirmez</b>La garde devient alors définitive.</li></ol>' },
      { h: 'Pendant la garde', html: '<p>Le récit de la première nuit, puis au moins une photo toutes les 48 heures, et le chat avec le Pet Sitter pendant toute la mission. Votre animal ne repart qu’avec vous : la remise et le retour se font avec un code.</p>' },
      { h: 'Sa fiche de soins', html: '<p>Médicaments, allergies, soins particuliers : vous remplissez et signez sa fiche de soins, que le Pet Sitter lit avant la garde.</p>' },
    ],
    faq: [
      ['La nuit d’essai est-elle obligatoire ?', 'Non, elle est facultative et réservée à la garde chez le Pet Sitter.'],
      ['Le Pet Sitter garde-t-il d’autres animaux en même temps ?', 'Une garde à la fois : votre animal n’est jamais un parmi d’autres.'],
    ],
    next: ['combien-ca-coute', 'garde-ou-visite'],
  },
  {
    slug: 'devenir-pet-sitter-combien-je-gagne',
    kicker: 'Pet Sitters',
    sitter: true,
    title: 'Devenir Pet Sitter : ce que vous recevez sur chaque mission',
    short: 'Vous fixez votre prix. Sur une garde à 100 €, vous recevez de 95 € à 99 €, et 100 € avec 4PetsGo Plus.',
    description: 'Devenir Pet Sitter avec 4PetsGo : inscription gratuite, vous fixez votre prix, commission de 5 % à 1 % selon votre niveau, 0 % avec 4PetsGo Plus. Ce que vous recevez sur une garde à 100 €.',
    answer: 'Vous fixez votre prix. <strong>Sur une garde à 100 €, vous recevez 95 €</strong> au premier niveau, jusqu’à 99 € au niveau Master, et 100 € avec 4PetsGo Plus. Les frais de service du propriétaire ne sont jamais pris sur votre part.',
    sections: [
      { h: 'Ce que vous recevez sur une garde à 100 €', html: '<table class="g-table"><tr><th>Votre situation</th><th>Vous recevez</th></tr><tr><td>Premier niveau (commission 5 %)</td><td>95,00 €</td></tr><tr><td>Niveau Master (commission 1 %)</td><td>99,00 €</td></tr><tr><td>4PetsGo Plus (commission 0 %)</td><td>100,00 €</td></tr></table><p class="g-note">4PetsGo Plus est facultatif : 9,90 € par mois ou 49,90 € par an. Chaque mission réussie vous rapporte des Paw Points ; à chaque niveau, votre commission baisse.</p>' },
      { h: 'Comment ça marche', html: '<ol class="g-steps"><li><b>Inscription gratuite</b>Sans abonnement ni frais d’entrée.</li><li><b>Vous recevez des demandes</b>Vous acceptez, refusez ou proposez votre prix.</li><li><b>Le propriétaire paie à la confirmation</b>Votre part vous attend pendant la garde.</li><li><b>Payé à la fin de la mission</b>Quand le propriétaire saisit le code de fin, votre part devient disponible.</li></ol>' },
      { h: 'Avant votre premier versement', html: '<p>Vous indiquez vos coordonnées bancaires et, si vous résidez dans l’Union européenne, votre numéro fiscal : la loi européenne (DAC7) l’exige des plateformes. Particulier ou professionnel, vous choisissez votre statut à l’inscription.</p>' },
    ],
    faq: [
      ['Qui fixe le prix ?', 'Vous, pour chaque demande : vous acceptez le prix proposé ou proposez le vôtre, jamais en dessous du prix minimum du pays.'],
      ['Combien de gardes en même temps ?', 'Une garde à la fois. Avec 4PetsGo Plus, vous pouvez régler plusieurs visites ou promenades le même jour.'],
    ],
    next: ['combien-ca-coute', 'pet-sitter-que-je-connais'],
  },
  {
    slug: 'pet-sitter-que-je-connais',
    kicker: 'Réserver',
    title: 'Faire garder par un Pet Sitter que je connais',
    short: 'Il s’inscrit gratuitement comme Pet Sitter, puis vous lui envoyez votre demande dans 4PetsGo.',
    description: 'Faire garder son animal par quelqu’un que vous connaissez déjà, avec 4PetsGo : il s’inscrit gratuitement comme Pet Sitter, apparaît dans votre recherche et vous lui envoyez votre demande, avec paiement, codes et nouvelles.',
    answer: 'Il s’inscrit <strong>gratuitement comme Pet Sitter</strong>. S’il habite près de chez vous, il apparaît dans votre recherche : ouvrez son profil et touchez <strong>« Envoyer une demande »</strong>.',
    sections: [
      { h: 'Pourquoi passer par 4PetsGo', html: '<p>Vous fixez le prix ensemble, vous ne payez qu’une fois la garde acceptée, la remise et le retour se font avec un code, et vous recevez des nouvelles dans le chat. Sa fiche de soins signée lui dit tout sur votre animal.</p>' },
      { h: 'Les étapes', html: '<ol class="g-steps"><li><b>Il crée son compte Pet Sitter</b>Sur 4petsgo.com, avec « Devenir Pet Sitter ».</li><li><b>Vous le trouvez dans votre recherche</b>Il apparaît parmi les Pet Sitters près de chez vous.</li><li><b>Vous lui envoyez votre demande</b>Depuis son profil, avec vos dates et votre animal.</li></ol>' },
    ],
    faq: [
      ['Puis-je le chercher par son nom ?', 'Pas encore : la recherche montre les Pet Sitters près de chez vous. Une fois inscrit, il y apparaît.'],
    ],
    next: ['combien-ca-coute', 'devenir-pet-sitter-combien-je-gagne'],
  },
  {
    slug: 'pension-ou-pet-sitter',
    kicker: 'Choisir',
    title: 'Pension ou Pet Sitter pour deux semaines ?',
    short: 'Chez un Pet Sitter, une seule garde à la fois, et des nouvelles au moins toutes les 48 heures.',
    description: 'Partir deux semaines : pension ou Pet Sitter ? Chez un Pet Sitter 4PetsGo, votre animal est le seul gardé, vous recevez des nouvelles au moins toutes les 48 heures et vous fixez le prix ensemble.',
    answer: 'Chez un Pet Sitter 4PetsGo, <strong>votre animal est le seul gardé</strong> : une garde à la fois. Vous recevez le récit de la première nuit, puis <strong>au moins une photo toutes les 48 heures</strong>.',
    sections: [
      { h: 'Ce que change un Pet Sitter', html: '<ul class="g-list"><li>Il vit dans une maison, au rythme du Pet Sitter, pas dans un box.</li><li>Une seule garde à la fois : il n’est jamais un parmi d’autres.</li><li>Des nouvelles et un chat pendant toute la garde.</li><li>Vous choisissez la personne, son logement et ses avis.</li></ul>' },
      { h: 'Pour deux semaines', html: '<p>Une garde peut durer de une nuit à 30 jours. Pour un long séjour, une nuit d’essai quelques jours avant vous rassure, et sa fiche de soins signée dit tout au Pet Sitter.</p>' },
      { h: 'Le prix', html: '<p>Vous le fixez avec le Pet Sitter, dès 8,50 € par jour en France, plus 10 % de frais de service. Vous ne payez qu’une fois la garde acceptée.</p>' },
    ],
    faq: [
      ['Que se passe-t-il si mon animal est malade pendant la garde ?', 'Le Pet Sitter suit sa fiche de soins signée et vous prévient dans le chat.'],
    ],
    next: ['premiere-fois', 'garde-ou-visite'],
  },
  {
    slug: 'garde-ou-visite',
    kicker: 'Choisir',
    title: 'Chez le Pet Sitter ou visite à domicile ?',
    short: 'La garde pour celui qui aime la compagnie, la visite pour le chat qui tient à sa maison.',
    description: 'Garde chez le Pet Sitter ou visite à domicile ? La garde pour l’animal qui aime la compagnie, la visite pour le chat qui garde ses habitudes. Comment choisir et ce que coûte chacun.',
    answer: '<strong>La garde chez le Pet Sitter</strong> convient à l’animal qui aime la compagnie : il dort chez lui. <strong>La visite à domicile</strong> convient au chat qui tient à sa maison : le Pet Sitter passe chez vous.',
    sections: [
      { h: 'Garde chez le Pet Sitter', html: '<ul class="g-list"><li>Votre animal dort chez le Pet Sitter, comme à la maison.</li><li>Une seule garde à la fois.</li><li>Nuit d’essai possible avant la garde.</li></ul>' },
      { h: 'Visite à domicile', html: '<ul class="g-list"><li>Le Pet Sitter vient chez vous : repas, litière, câlins.</li><li>Votre animal garde ses habitudes et son territoire.</li><li>Des frais de déplacement aller-retour, calculés selon la distance, s’ajoutent au prix.</li></ul>' },
    ],
    faq: [
      ['Et pour un lapin ou un oiseau ?', 'Les deux services sont possibles, selon les animaux que le Pet Sitter accepte : lapins et rongeurs, oiseaux, poissons, reptiles.'],
    ],
    next: ['premiere-fois', 'promenade-chien-midi'],
  },
  {
    slug: 'promenade-chien-midi',
    kicker: 'Au quotidien',
    title: 'Je ne peux pas rentrer à midi',
    short: 'Un Pet Sitter près de chez vous promène votre chien pendant la journée.',
    description: 'Vous ne pouvez pas rentrer à midi pour sortir votre chien ? Un Pet Sitter près de chez vous le promène pendant la journée. Prix fixé ensemble, paiement à la confirmation.',
    answer: 'Réservez <strong>une promenade</strong> : un Pet Sitter près de chez vous promène votre chien pendant la journée. Vous fixez le prix ensemble.',
    sections: [
      { h: 'Comment ça marche', html: '<ol class="g-steps"><li><b>Vous choisissez « Promenade »</b>Le jour et le nombre de promenades.</li><li><b>Le Pet Sitter accepte ou propose un prix</b>Vous ne payez qu’une fois d’accord.</li><li><b>Il promène votre chien</b>Et vous donne des nouvelles dans le chat.</li></ol>' },
      { h: 'Le prix', html: '<p>Chaque Pet Sitter fixe le prix d’une promenade. Comme il se déplace, des frais de déplacement aller-retour, calculés selon la distance, s’ajoutent, plus 10 % de frais de service.</p>' },
    ],
    faq: [
      ['La promenade est-elle seulement pour les chiens ?', 'Oui. Pour un chat, choisissez la visite à domicile.'],
    ],
    next: ['garde-ou-visite', 'combien-ca-coute'],
  },
  {
    slug: 'pet-sitter-annule',
    kicker: 'Annulation',
    title: 'Et si le Pet Sitter annule ?',
    short: 'Vous êtes remboursé à 100 %, frais de service compris.',
    description: 'Si le Pet Sitter annule votre garde, 4PetsGo vous rembourse à 100 %, frais de service compris, et vous prévient tout de suite. Ce qui se passe ensuite.',
    answer: 'Si le Pet Sitter annule, <strong>vous êtes remboursé à 100 %, frais de service compris</strong>. 4PetsGo vous prévient tout de suite par une alerte dans l’application.',
    sections: [
      { h: 'Ce qui se passe', html: '<ol class="g-steps"><li><b>Une alerte vous prévient</b>Elle reste affichée jusqu’à ce que vous l’ayez lue.</li><li><b>Remboursement complet</b>Le prix et les frais de service.</li><li><b>Vous envoyez une nouvelle demande</b>À d’autres Pet Sitters près de chez vous.</li></ol>' },
      { h: 'Et si c’est moi qui annule ?', html: '<table class="g-table"><tr><th>Vous annulez</th><th>Remboursé</th></tr><tr><td>Plus de 7 jours avant</td><td>100 %</td></tr><tr><td>De 7 à 3 jours avant</td><td>75 %</td></tr><tr><td>De 72 à 24 heures avant</td><td>50 %</td></tr><tr><td>Moins de 24 heures avant</td><td>0 %</td></tr></table><p class="g-note">Les frais de service ne sont pas remboursés quand c’est vous qui annulez.</p>' },
    ],
    faq: [
      ['Puis-je annuler avant d’avoir payé ?', 'Oui : tant que vous n’avez pas payé, il n’y a rien à rembourser.'],
    ],
    next: ['combien-ca-coute', 'premiere-fois'],
  },
];
