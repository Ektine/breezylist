// ⚠️ C'est le SEUL fichier qui sait OÙ sont stockées les données.
// À l'étape 9, on remplacera localStorage par Supabase ICI, et nulle part ailleurs.
// Les fonctions sont "async" dès maintenant, parce que celles de Supabase le seront.

const CLE_STOCKAGE = "breezylist-donnees";

function lireDonnees() {
  const brut = localStorage.getItem(CLE_STOCKAGE);
  if (brut) return JSON.parse(brut);
  // Premier lancement : on charge les données de départ
  const initiales = donneesInitiales();
  ecrireDonnees(initiales);
  return initiales;
}

function ecrireDonnees(donnees) {
  localStorage.setItem(CLE_STOCKAGE, JSON.stringify(donnees));
}

const store = {
  UNITES: ["g", "kg", "ml", "cl", "L", "pièce", "tranche", "c. à soupe",
           "c. à café", "sachet", "paquet", "boîte", "botte", "pot"],

  async listerRayons() {
    return lireDonnees().rayons.sort((a, b) => a.ordre - b.ordre);
  },

  async listerProduits() {
    return lireDonnees().produits.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  },

  // Ajoute le produit s'il n'a pas d'id, sinon le met à jour
  async enregistrerProduit(produit) {
    const donnees = lireDonnees();
    if (produit.id) {
      const index = donnees.produits.findIndex((p) => p.id === produit.id);
      donnees.produits[index] = produit;
    } else {
      produit.id = crypto.randomUUID();
      donnees.produits.push(produit);
    }
    ecrireDonnees(donnees);
    return produit;
  },

  async supprimerProduit(id) {
    const donnees = lireDonnees();
    donnees.produits = donnees.produits.filter((p) => p.id !== id);
    ecrireDonnees(donnees);
  },
};