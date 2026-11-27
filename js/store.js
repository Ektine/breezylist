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
    supprimerDans("recettes", id);
  },
};