# BreezyList

PWA familiale : on planifie les menus de la semaine, la liste de courses se calcule toute seule.
Utilisateurs : 3 personnes, toutes sur Android, peu techniques. L'interface doit rester très simple.

## Travailler avec moi

- Réponds en français, de façon concise.
- Je débute (bases HTML/CSS, peu de JavaScript) : explique le pourquoi des choix importants.
- Avance étape par étape. Pose-moi tes questions AVANT de commencer une étape, pas pendant.
- Après chaque étape, donne des tests précis : quelle page ouvrir, quoi toucher, quel résultat attendre.
- Code et commentaires en français.
- Propose des améliorations d'expérience utilisateur, mais ne les ajoute pas sans mon accord.
- Un commit par étape. Demande-moi avant de faire un `git push` : il met l'appli en ligne.

## Technique

- HTML / CSS / JavaScript simples : pas de framework, pas de npm, pas d'étape de build.
- Test en local : extension Live Server de VS Code (⚠️ ce sont les vraies données de Supabase). Hébergement prévu : GitHub Pages (dépôt public).
- Scripts classiques (pas de modules) : l'ordre dans `index.html` compte.
  `lib/supabase` → `outils` → `fenetres` → `connexion` → `store` → `synchro` → `produits` → `recettes` → `planning` → `liste` → `app`

| Fichier | Rôle |
|---|---|
| `js/store.js` | SEUL fichier par lequel les pages lisent et modifient les données : copie du téléphone + file des envois |
| `js/synchro.js` | Échanges avec Supabase : envoie la file, reçoit les changements en direct, message « Hors ligne » |
| `js/outils.js` | Texte, dates ISO, pluriel des unités |
| `js/fenetres.js` | Fenêtres : ouverture, fermeture, `demander()` et `informer()` (jamais `confirm` ni `alert`) |
| `js/connexion.js` | Accès à Supabase (`clientSupabase`), page de connexion, déconnexion. Appelle `ouvrirAppli()` |
| `lib/supabase.js` | Bibliothèque officielle supabase-js 2.121.0, copiée ici pour marcher hors ligne. Ne pas modifier |
| `js/produits.js`, `recettes.js`, `planning.js`, `liste.js` | Une page chacun |
| `js/app.js` | Onglets, démarrage, service worker |
| `sw.js` | Hors ligne. Tout nouveau fichier doit être ajouté à `FICHIERS`. Augmenter `VERSION` avant chaque `git push`, sinon les téléphones gardent l'ancienne version |
| `supabase/*.sql` | Copie du SQL exécuté dans Supabase (tables, sécurité, données de départ). À tenir à jour à chaque changement |
| `manifest.webmanifest` | Nom, couleurs et icônes de l'appli installée |

Couleurs (dans `:root` de `style.css`) : vert du logo partout, orange réservé aux petites touches
(aujourd'hui, restes, suggestion 🎲, favoris ★).

## Données

Les vraies données sont dans Supabase. Sur le téléphone (localStorage) :
`breezylist-copie` (copie complète, `liste` limitée à 6 mois), `breezylist-envois` (modifications
pas encore envoyées), `breezylist-connexion` (session). `breezylist-donnees` = ancien format, inutilisé.


- `rayons` : id, nom, parent (sous-rayon) ou null, ordre
- `produits` : id, nom, rayonId, unite, marque (facultative), achat, favori
- `recettes` : id, nom, portions, categories[], notes, ingredients[{ produitId, quantite }]
- `planning` : id, date (AAAA-MM-JJ), repas (midi/soir), personnes, recetteId, restesDe
- `liste` : id, semaine, produitId, manuel, quantiteManuelle, marque, coche,
  quantiteAchetee (null = inconnue), sansQuantiteAchetes

## Règles métier (déjà décidées, ne pas changer sans demander)

- La semaine va du samedi au vendredi, car les courses se font le vendredi soir.
- 3 personnes par défaut. Toutes les cases du planning démarrent vides.
- Quantité = quantité de la recette × (personnes + personnes des repas « restes ») ÷ portions.
- Un repas « restes » a `recetteId: null` et `restesDe` = id du repas d'origine. Il n'ajoute rien lui-même.
- Une seule unité par produit, donc aucune conversion.
- Les unités entières (pièce, boîte, paquet…) sont arrondies au-dessus.
- `achat` : `recette` (« Selon les besoins ») ou `placard` (« Toujours en stock » : jamais ajouté seul,
  affiché dans « À vérifier à la maison »).
- `favori` (indépendant de `achat`) : pastille d'ajout rapide sur la liste, sauf si le produit est déjà
  dans la liste ou dans « À vérifier ».
- La marque du produit n'est qu'une suggestion, modifiable sur chaque ligne de la liste.
- Si le besoin d'un article coché augmente, il revient à acheter avec seulement le manque (« Déjà pris : … »).
- « Courses terminées » coche tout, après un message d'avertissement. Rien n'est supprimé.
- L'historique du planning est conservé (il sert à « Pas mangé depuis… » et à « Inspire-moi »).
- Une recette est un conteneur de produits : pas d'étapes de préparation, pas de photo.

## Protection des données

- Ne jamais effacer ni renommer la clé `breezylist-donnees`.
- Ne jamais vider `breezylist-envois` sans avoir envoyé son contenu (sauf déconnexion confirmée).
- Si le format des données change : migration SQL dans Supabase, puis `MODELES` dans `store.js`.
  Des téléphones peuvent encore avoir l'ancienne version de l'appli : ajouter des colonnes avec une
  valeur par défaut, ne pas en supprimer ni en renommer.
- Commits avec l'adresse anonyme GitHub (réglée dans ce dépôt), jamais l'adresse personnelle.
- Le dépôt est public : jamais de mot de passe, de clé secrète ni de sauvegarde JSON dans Git.

## Avancement

- [x] Étapes 0 à 7 : environnement, besoins, modèle, squelette, produits, recettes, planning, liste
- [x] Corrections après l'étape 7, logo définitif (`icons/`)
- [x] Étape 8 : PWA, pluriel des unités, en ligne sur https://ektine.github.io/breezylist/
  - Décidé : pas d'export / import JSON dans l'appli (sauvegardes à l'étape 11)
- [x] Étape 9 : Supabase (synchronisation, connexion, sécurité)
  - [x] 9a : tables, règles de sécurité, rayons et produits de départ
  - [x] 9b : page de connexion
  - [x] 9c : données en ligne, synchronisation instantanée, mode hors ligne
- [ ] Étape 10 : mise en service pour la famille
- [ ] Étape 11 : sauvegardes automatiques + requête régulière contre la mise en pause de Supabase

À faire aussi : bouton « Dupliquer une recette ».

### Étape 9 : décisions

1. Un compte par personne, données communes à toute la famille.
2. Pas d'import des anciennes données (c'étaient des tests) : on part de la liste d'origine.
   Les imports en masse se font par SQL via Claude Code, après la 9c et avant l'étape 10.
3. Synchronisation instantanée entre les téléphones.
4. Connexion par e-mail et mot de passe, comptes créés par moi dans Supabase, inscription fermée.
5. Les 3 personnes peuvent tout modifier et supprimer. Mot de passe oublié : changé par moi dans Supabase, pas de lien dans l'appli.
6. Conflit : la dernière modification gagne (`modifie_le`, heure du téléphone). Exception : une suppression l'emporte toujours.

### Supabase

- Projet : https://uemrgbushmatdinllddi.supabase.co
- Un compte n'a accès aux données que s'il est aussi dans `prive.membres` (à ajouter par SQL).
- Colonnes en `snake_case` (`rayon_id`), appli en `camelCase` (`rayonId`) : conversion dans `synchro.js`.
- L'id d'une ligne de `liste` se déduit de la semaine et du produit (`idLigne`) : pas de doublon entre téléphones.
- Toute nouvelle table : ajoutée à la publication `supabase_realtime`, RLS, règle « Famille seulement », aucun droit pour `anon`.

Contraintes : région UE, RLS activé sur toutes les tables, seule la clé publique dans le code
(jamais la clé secrète / `service_role`), et la liste doit rester utilisable sans réseau au magasin.
