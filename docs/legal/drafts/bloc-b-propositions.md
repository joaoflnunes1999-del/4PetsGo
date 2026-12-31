# Revue juridique, bloc B : propositions B2, B4, B7, B9

Brouillon du 31/12/2026, à valider par le fondateur puis par un avocat. Rien n'est construit tant que le fondateur n'a pas
approuvé. Aucune commission ni aucun prix ne change.

## B2. Documents du Pet Sitter professionnel

**Quoi.** Deux justificatifs : l'attestation d'assurance responsabilité civile (garde d'animaux confiés) et le justificatif
de qualification exigé par la réglementation (ACACED ou certificat équivalent ; en France, aussi la déclaration à la DDPP
pour une activité de garde à titre commercial). ⚠️ La liste exacte par pays est à fixer avec l'avocat.

**Demander.** Carte « Mes justificatifs » dans l'écran du crayon et dans « Mon statut » (professionnels seulement) : pour
chaque document, photo ou PDF (10 Mo, 3 fichiers au plus) et **date de fin de validité** obligatoire. Rappel dans l'app
30 jours puis 7 jours avant la fin.

**Garder.** Bucket privé `pro-documents`, dossier `{uid}/` ; table `sitter_documents` (type, chemin, date de fin, état,
date de contrôle, motif d'un refus). Lecture : le Pet Sitter (les siens) et l'admin du fondateur, **jamais les Owners ni
les autres membres** ; écriture des fichiers par le Pet Sitter, de l'état par le serveur seulement. Liens signés de 10 min
pour l'admin.

**Valider.** À la main par le fondateur dans l'admin (onglet « Justificatifs » : document, nom de l'entreprise vérifiée,
« Valider » / « Refuser » avec motif). Pas de contrôle automatique : aucun registre public de ces documents.

**Effacer.** Un document expiré depuis 3 mois, remplacé ou refusé : effacé (tâche cron quotidienne). Fermeture du compte :
effacé tout de suite. ⚠️ Durée à confirmer avec l'avocat (preuve en cas de litige : peut-être 5 ans pour l'attestation
d'assurance couvrant une mission passée).

**Badge.** « Professionnel vérifié » seulement si entreprise vérifiée **et** les deux documents validés et en cours de
validité ; il disparaît seul à la date de fin. Le badge « Entreprise vérifiée » reste tel quel en attendant.

**Données.** Nouvelle table et nouveau bucket (migration), politique de confidentialité à compléter (catégorie
« justificatifs professionnels »).

**Construit le 31/12/2026 (écarts à valider).** Un fichier par document (au lieu de 3) ; la purge passe chaque heure
avec celle des stories (au lieu d'une fois par jour) ; un document refusé reste 30 jours, le temps que le Pet Sitter lise le
motif ; un renouvellement en attente ne retire pas le badge : l'ancien document n'est remplacé qu'une fois le nouveau
validé ; revenir à « Particulier » efface aussi les documents.

**Brouillon pour la politique de confidentialité (§2, à faire relire, rien n'est en ligne).**
> *Justificatifs professionnels.* Si vous êtes Pet Sitter professionnel, vous pouvez nous transmettre votre attestation
> d'assurance responsabilité civile et votre justificatif de qualification, avec leur date de fin de validité. Ils servent
> uniquement à vérifier votre statut et à afficher le badge « Professionnel vérifié ». Ils sont conservés dans un espace
> privé : seuls vous et 4PetsGo y avez accès, jamais les propriétaires ni les autres membres. Ils sont effacés 3 mois
> après leur fin de validité, dès qu'un nouveau document les remplace, 30 jours après un refus, si vous redevenez
> particulier, et à la fermeture de votre compte. ⚠️ Durée à confirmer (voir « Effacer »).

## B4. Alerte interne : particulier qui dépasse un seuil

**Quoi.** Dans l'admin du fondateur seulement, une liste « Particuliers à surveiller » : Pet Sitters au statut
« Particulier » qui dépassent, sur les 12 derniers mois, **un nombre de missions terminées** ou **un montant reçu**.

**Seuils.** Dans `private.app_settings` (`individual_watch_missions`, `individual_watch_cents`), modifiables sans nouvelle
version. ⚠️ Valeurs fixées par l'avocat. Pour information seulement, des repères existent déjà : les seuils DAC7
(30 transactions ou 2 000 € par an) déclenchent la déclaration fiscale, pas un changement de statut.

**Comportement.** Aucun blocage, aucun message au Pet Sitter, aucun changement automatique de statut. L'admin montre le
nombre de missions, le montant, la date du dépassement et un bouton « Contacté le … » pour noter le suivi. Une pastille
sur l'onglet de l'admin quand un nouveau profil entre dans la liste.

**Données.** Une fonction de lecture pour l'admin (calculée depuis `missions` et `wallet_entries`), une petite table de
suivi. Rien de visible côté membres.

## B7. Accident, fuite ou urgence vétérinaire

**Avant la mission (fiche de soins, déjà signée par l'Owner).** Trois champs ajoutés à la fiche :
1. **Contact d'urgence** : nom et téléphone d'une personne joignable pendant la mission (en plus de l'Owner).
2. **Vétérinaire habituel** : nom, adresse, téléphone (facultatif).
3. **Autorisation de soins urgents** : « J'autorise le Pet Sitter à faire soigner mon animal en urgence si je ne suis pas
   joignable, jusqu'à … € » (montant choisi par l'Owner, 0 = toujours me joindre d'abord). Cette partie entre dans la
   signature (copie, empreinte, date).

Le Pet Sitter voit ces informations avec la fiche de soins, seulement quand la mission est confirmée.

**Pendant la mission.** Bouton « Urgence » dans le chat de la mission (les deux parties) : une feuille avec, dans l'ordre,
« Appeler le propriétaire », « Appeler le contact d'urgence », « Vétérinaire habituel », « Trouver un vétérinaire de garde »
(carte), et les gestes à faire en cas de fuite (prévenir tout de suite, signaler la puce I-CAD en France). Chaque appui
écrit un événement dans le chat (« Urgence signalée à 14 h 05 ») : trace pour les deux.

**Qui paie.** Les frais vétérinaires sont à la charge de l'Owner (son animal), dans la limite de l'autorisation ; au-delà,
seulement avec son accord. Si le Pet Sitter a commis une faute, son assurance RC intervient. 4PetsGo n'avance pas les frais
et ne fournit pas d'assurance. ⚠️ À écrire dans les Conditions avec l'avocat.

**Animaux refusés.** Déjà refusés par l'app : chevaux et animaux de la ferme. À ajouter dans les Conditions : animaux
dangereux au sens de la loi (chiens de 1re catégorie en France, ⚠️ liste par pays), animaux sauvages ou dont la détention
est interdite, animal malade contagieux non signalé. L'Owner l'atteste déjà dans la fiche de soins (point à ajouter à
l'attestation).

## B9. Niveaux et Paw Points : récompenser aussi la qualité

Aujourd'hui : 30 Paw Points par mission terminée (+20 la première, ×1,5 avec un Owner du Club), First Night Update (5 à 10),
Walk Updates, photos programmées. Les avis ne donnent rien.

**Proposition (les commissions et les seuils des niveaux ne changent pas) :**
1. **Avis** : +10 pour un avis de 5 étoiles, +5 pour 4 étoiles, 0 pour 3, **−10 pour 1 ou 2 étoiles**. Ajoutés à la
   publication de l'avis (le serveur décide, ledger `paw_points_ledger`, raison `review`).
2. **Bilans** : le First Night Update et les Walk Updates gardent leur barème ; un bilan **lu et « aimé » par l'Owner**
   donne +2.
3. **Fiabilité** : une annulation par le Pet Sitter retire 30 Paw Points (moins de 48 h avant : 50). Jamais sous 0.
4. **Plafond** : au plus 60 Paw Points de qualité par mission, pour que la quantité ne soit pas remplacée par des avis
   achetés entre amis.
5. **Affichage** : sur l'écran des niveaux, une ligne « Qualité » à côté de « Missions » pour que le Pet Sitter voie d'où
   viennent ses points.

Risque : un Owner pourrait faire pression avec un avis négatif ; l'avis négatif ne compte que si la mission est terminée
et que l'avis est publié (fenêtre déjà existante).

## Points encore ouverts du bloc B

- **B1, article des Conditions** : le brouillon du fondateur (« À l'inscription, le Pet Sitter déclare agir comme
  particulier ou comme professionnel… ») n'est pas encore dans les Conditions. Il cite les justificatifs du professionnel :
  à ajouter avec B2.
- **B5, App Store** : aucun achat par l'iPhone pour l'instant (abonnement seulement sur le site). Quand l'achat Apple
  arrivera, la résiliation passe par les réglages de l'iPhone (Apple l'impose) : un lien « Gérer dans l'App Store » le dira.
- **B5, rappel avant renouvellement** : Stripe peut envoyer l'e-mail de rappel avant chaque renouvellement annuel
  (réglage du tableau de bord Stripe, « Upcoming renewal events ») ; à activer par le fondateur. Obligatoire en France pour
  les contrats reconduits tacitement (art. L215-1 du Code de la consommation, ⚠️ à confirmer).
