// ⚠️ C'est le SEUL fichier qui sait OÙ sont stockées les données.
// À l'étape 9, on remplacera localStorage par Supabase ICI, et nulle part ailleurs.

const CLE_STOCKAGE = "breezylist-donnees";

function lireDonnees() {
  const brut = localStorage.getItem(CLE_STOCKAGE);
  if (!brut) {
    const initiales = donneesInitiales();
    ecrireDonnees(initiales);
    return initiales;
  }
  const donnees = JSON.parse(brut);
  migrer(donnees);
  return donnees;
}

// Met à jour les anciennes données quand leur format change
function migrer(donnees) {
  // Étape 7 : les cases toujoursEnStock / courant deviennent le champ "achat"
  for (const produit of donnees.produits) {
    if (produit.achat) continue; // déjà au nouveau format
    produit.achat = produit.toujoursEnStock ? "placard" : produit.courant ? "regulier" : "recette";
    delete produit.toujoursEnStock;
    delete produit.courant;
  }
  donnees.liste ??= []; // crée la table si elle n'existe pas

  // Corrections après l'étape 7 : on mémorise ce qui a déjà été acheté.
  // null = inconnu (ligne cochée avant cette version) : elle reste simplement cochée
  for (const ligne of donnees.liste) {
    ligne.quantiteAchetee ??= null;
    ligne.sansQuantiteAchetes ??= 0;
  }
}

function ecrireDonnees(donnees) {
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(donnees));
}

// Ajoute l'objet s'il n'a pas d'id, sinon le met à jour (valable pour toutes les tables)
function enregistrerDans(nomTable, objet) {
  const donnees = lireDonnees();
  if (objet.id) {
    const index = donnees[nomTable].findIndex((o) => o.id === objet.id);
    donnees[nomTable][index] = objet;
  } else {
    objet.id = crypto.randomUUID();
    donnees[nomTable].push(objet);
  }
  ecrireDonnees(donnees);
  return objet;
}

function supprimerDans(nomTable, id) {
  const donnees = lireDonnees();
  donnees[nomTable] = donnees[nomTable].filter((o) => o.id !== id);
  ecrireDonnees(donnees);
}

const parNom = (a, b) => a.nom.localeCompare(b.nom, "fr");

const store = {
  UNITES: ["g", "kg", "ml", "cl", "L", "pièce", "tranche", "c. à soupe",
           "c. à café", "sachet", "paquet", "boîte", "botte", "pot"],

  CATEGORIES: ["Entrée", "Plat", "Dessert", "Rapide", "Végétarien", "Viande",
               "Poisson", "Pâtes", "Gratin", "Soupe", "Salade", "Wraps/Fajitas",
               "Pizza & tartes", "Apéro dînatoire", "Repas d'été", "Repas d'hiver",
               "Thermomix", "Jow"],

  // --- Rayons ---
  async listerRayons() {
    return lireDonnees().rayons.sort((a, b) => a.ordre - b.ordre);
  },

  // --- Produits ---
  async listerProduits() {
    return lireDonnees().produits.sort(parNom);
  },

  async enregistrerProduit(produit) {
    return enregistrerDans("produits", produit);
  },
  
  // Les recettes qui contiennent ce produit
  async recettesAvecProduit(id) {
    return lireDonnees().recettes.filter((r) => r.ingredients.some((i) => i.produitId === id));
  },

  async supprimerProduit(id) {
    // Sécurité : on refuse de supprimer un produit utilisé dans une recette
    const utilisees = await store.recettesAvecProduit(id);
    if (utilisees.length > 0) {
      throw new Error(`Impossible : ce produit est utilisé dans ${utilisees.map((r) => r.nom).join(", ")}.`);
    }
    supprimerDans("produits", id);
  },

  // --- Recettes ---
  async listerRecettes() {
    return lireDonnees().recettes.sort(parNom);
  },
  async enregistrerRecette(recette) {
    return enregistrerDans("recettes", recette);
  },
  // Ce qui disparaîtrait du planning en supprimant la recette (pour avertir avant)
  async impactSuppressionRecette(id) {
    const { planning } = lireDonnees();
    const repas = planning.filter((e) => e.recetteId === id);
    const ids = repas.map((e) => e.id);
    const restesAVenir = planning.filter((e) => ids.includes(e.restesDe) && e.date >= aujourdhui());
    return { repas: repas.length, restesAVenir: restesAVenir.length };
  },
  async supprimerRecette(id) {
  const donnees = lireDonnees();
  const prevue = donnees.planning.some((e) => e.recetteId === id && e.date >= aujourdhui());
  if (prevue) {
    throw new Error("Impossible : cette recette est prévue dans le planning. Retire-la d'abord du planning.");
  }
  // On efface aussi son historique, et les restes qui en dépendaient
  const idsEntrees = donnees.planning.filter((e) => e.recetteId === id).map((e) => e.id);
  donnees.planning = donnees.planning.filter(
    (e) => !idsEntrees.includes(e.id) && !idsEntrees.includes(e.restesDe));
  donnees.recettes = donnees.recettes.filter((r) => r.id !== id);
  ecrireDonnees(donnees);
  },

  // --- Planning ---
  // Une entrée = { id, date, repas ("midi"/"soir"), personnes, recetteId, restesDe }
  // Pour des restes : recetteId = null et restesDe = id de l'entrée d'origine
  async listerPlanning() {
    return lireDonnees().planning;
  },
  async enregistrerEntree(entree) {
    return enregistrerDans("planning", entree);
  },
  async supprimerEntree(id) {
    // Retire l'entrée ET les restes qui en dépendaient
    const donnees = lireDonnees();
    donnees.planning = donnees.planning.filter((e) => e.id !== id && e.restesDe !== id);
    ecrireDonnees(donnees);
  },

  // --- Liste de courses ---
  // Une ligne mémorise ce qui ne se calcule pas : case cochée, marque, ajout manuel
  // { id, semaine, produitId, manuel, quantiteManuelle, marque, coche,
  //   quantiteAchetee, sansQuantiteAchetes }
  // Les deux derniers retiennent le besoin au moment où l'article a été coché :
  // si le besoin augmente ensuite, on sait combien il manque.
  async listerListe(semaine) {
    return lireDonnees().liste.filter((l) => l.semaine === semaine);
  },
  async enregistrerLigne(ligne) {
    return enregistrerDans("liste", ligne);
  },
  async supprimerLigne(id) {
    supprimerDans("liste", id);
  },
  
};