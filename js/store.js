// ⚠️ C'est le SEUL fichier qui sait OÙ sont stockées les données.
// À l'étape 9, on remplacera localStorage par Supabase ICI, et nulle part ailleurs.

const CLE_STOCKAGE = "breezylist-donnees";

function lireDonnees() {
  const brut = localStorage.getItem(CLE_STOCKAGE);
  if (brut) return JSON.parse(brut);
  const initiales = donneesInitiales();
  ecrireDonnees(initiales);
  return initiales;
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
  
  async supprimerProduit(id) {
    // Sécurité : on refuse de supprimer un produit utilisé dans une recette
    const utilisees = lireDonnees().recettes.filter((r) =>
      r.ingredients.some((i) => i.produitId === id));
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


};