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
- Test en local : extension Live Server de VS Code. Hébergement prévu : GitHub Pages (dépôt public).
- Scripts classiques (pas de modules) : l'ordre dans `index.html` compte.
  `outils` → `fenetres` → `donnees-initiales` → `store` → `produits` → `recettes` → `planning` → `liste` → `app`

| Fichier | Rôle |
|---|---|
| `js/store.js` | SEUL fichier qui accède aux données. Fonctions `async` en prévision de Supabase |
| `js/donnees-initiales.js` | Rayons et produits du premier lancement |
| `js/outils.js` | Texte, dates ISO, pluriel des unités |
| `js/fenetres.js` | Fenêtres : ouverture, fermeture, `demander()` et `informer()` (jamais `confirm` ni `alert`) |
| `js/produits.js`, `recettes.js`, `planning.js`, `liste.js` | Une page chacun |
| `js/app.js` | Onglets, démarrage, service worker |
| `sw.js` | Hors ligne. Tout nouveau fichier doit être ajouté à `FICHIERS`. Augmenter `VERSION` avant chaque `git push`, sinon les téléphones gardent l'ancienne version |
| `manifest.webmanifest` | Nom, couleurs et icônes de l'appli installée |

Couleurs (dans `:root` de `style.css`) : vert du logo partout, orange réservé aux petites touches
(aujourd'hui, restes, suggestion 🎲).

## Données (localStorage, clé `breezylist-donnees`)

- `rayons` : id, nom, parent (sous-rayon) ou null, ordre
- `produits` : id, nom, rayonId, unite, marque (facultative), achat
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
- `achat` : `recette` (selon les plats), `regulier` (+ pastille d'ajout rapide),
  `placard` (jamais ajouté seul, affiché dans « À vérifier dans le placard »).
- La marque du produit n'est qu'une suggestion, modifiable sur chaque ligne de la liste.
- Si le besoin d'un article coché augmente, il revient à acheter avec seulement le manque (« Déjà pris : … »).
- « Courses terminées » coche tout, après un message d'avertissement. Rien n'est supprimé.
- L'historique du planning est conservé (il sert à « Pas mangé depuis… » et à « Inspire-moi »).
- Une recette est un conteneur de produits : pas d'étapes de préparation, pas de photo.

## Protection des données

- Ne jamais effacer ni renommer la clé `breezylist-donnees`.
- Si le format des données change, compléter `migrer()` dans `store.js` pour convertir l'existant.
- Commits avec l'adresse anonyme GitHub (réglée dans ce dépôt), jamais l'adresse personnelle.
- Le dépôt est public : jamais de mot de passe, de clé secrète ni de sauvegarde JSON dans Git.

## Avancement

- [x] Étapes 0 à 7 : environnement, besoins, modèle, squelette, produits, recettes, planning, liste
- [x] Corrections après l'étape 7, logo définitif (`icons/`)
- [x] Étape 8 : PWA, pluriel des unités, en ligne sur https://ektine.github.io/breezylist/
  - Décidé : pas d'export / import JSON dans l'appli (import unique à l'étape 9, sauvegardes à l'étape 11)
- [ ] Étape 9 : Supabase (synchronisation, connexion, sécurité)
- [ ] Étape 10 : mise en service pour la famille
- [ ] Étape 11 : sauvegardes automatiques + requête régulière contre la mise en pause de Supabase

À faire aussi : bouton « Dupliquer une recette ».

### Étape 9 : questions encore ouvertes

1. Un compte partagé pour la famille, ou un compte par personne ?
2. Repartir de zéro, ou importer la sauvegarde JSON ?
3. Synchronisation instantanée, ou à la réouverture de l'appli ?

Contraintes : région UE, RLS activé sur toutes les tables, seule la clé publique dans le code
(jamais la clé secrète / `service_role`), et la liste doit rester utilisable sans réseau au magasin.
