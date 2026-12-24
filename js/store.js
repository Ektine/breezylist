// ⚠️ C'est le SEUL fichier que les pages utilisent pour lire et modifier les données.
//
// Les vraies données sont dans Supabase. Le téléphone en garde une COPIE :
// - on lit toujours la copie : c'est immédiat, et ça marche sans réseau ;
// - on modifie la copie ET on note la modification dans la file des ENVOIS.
// synchro.js s'occupe ensuite d'envoyer la file et de recevoir les changements des autres.
//
// L'ancienne clé "breezylist-donnees" (avant Supabase) n'est plus utilisée, mais on n'y touche pas.

const CLE_COPIE = "breezylist-copie";
const CLE_ENVOIS = "breezylist-envois";

// Les champs de chaque table (en plus de l'id), avec leur valeur par défaut
const MODELES = {
  rayons: { nom: "", parent: null, ordre: 0 },
  produits: { nom: "", rayonId: null, unite: "", marque: "", achat: "recette", favori: false },
  recettes: { nom: "", portions: 3, categories: [], notes: "", ingredients: [] },
  planning: { date: null, repas: "midi", personnes: 3, recetteId: null, restesDe: null },
  liste: { semaine: null, produitId: null, manuel: false, quantiteManuelle: null, marque: null,
           coche: false, quantiteAchetee: null, sansQuantiteAchetes: 0 },
};
const TABLES = Object.keys(MODELES);

// ========== La copie du téléphone ==========

function lireCopie() {
  const brut = localStorage.getItem(CLE_COPIE);
  if (!brut) return Object.fromEntries(TABLES.map((table) => [table, []]));
  const donnees = JSON.parse(brut);
  // Jusqu'à la v4 de l'appli, les favoris étaient des « achats réguliers »
  for (const produit of donnees.produits) {
    if (produit.achat === "regulier") Object.assign(produit, { achat: "recette", favori: true });
  }
  return donnees;
}

function ecrireCopie(donnees) {
  // Toujours dans le même ordre : on voit ainsi facilement si quelque chose a changé.
  // Les id commencent par la date de création, donc c'est aussi l'ordre d'ajout
  for (const table of TABLES) donnees[table].sort((a, b) => (a.id < b.id ? -1 : 1));
  localStorage.setItem(CLE_COPIE, JSON.stringify(donnees));
}

// Garde seulement les champs connus, toujours dans le même ordre
function nettoyer(table, objet) {
  const propre = { id: objet.id };
  for (const [champ, defaut] of Object.entries(MODELES[table])) propre[champ] = objet[champ] ?? defaut;
  if (table === "recettes") {
    propre.ingredients = propre.ingredients.map(({ produitId, quantite }) => ({ produitId, quantite: quantite ?? null }));
  }
  return propre;
}

function placer(donnees, table, objet) {
  const index = donnees[table].findIndex((o) => o.id === objet.id);
  if (index === -1) donnees[table].push(objet);
  else donnees[table][index] = objet;
}

// Retire un objet et tout ce qui en dépend, comme Supabase (« on delete cascade »)
function retirer(donnees, table, id) {
  donnees[table] = donnees[table].filter((o) => o.id !== id);
  const dependants = {
    recettes: () => donnees.planning.filter((e) => e.recetteId === id).forEach((e) => retirer(donnees, "planning", e.id)),
    planning: () => donnees.planning.filter((e) => e.restesDe === id).forEach((e) => retirer(donnees, "planning", e.id)),
    produits: () => (donnees.liste = donnees.liste.filter((l) => l.produitId !== id)),
  };
  dependants[table]?.();
}

// ========== La file des envois ==========
// Un envoi = { numero, table, action, id, objet, modifieLe }
// action : "ecrire" (ajoute ou remplace), "modifier" (seulement si l'objet existe encore) ou "supprimer"

function lireEnvois() {
  return JSON.parse(localStorage.getItem(CLE_ENVOIS) ?? "[]");
}

function appliquerEnvoi(donnees, { table, action, id, objet }) {
  if (action === "supprimer") retirer(donnees, table, id);
  else if (action === "ecrire" || donnees[table].some((o) => o.id === id)) placer(donnees, table, objet);
}

function modifier(table, action, id, objet = null) {
  const envoi = { numero: crypto.randomUUID(), table, action, id, objet, modifieLe: new Date().toISOString() };
  localStorage.setItem(CLE_ENVOIS, JSON.stringify([...lireEnvois(), envoi]));
  const donnees = lireCopie();
  appliquerEnvoi(donnees, envoi);
  ecrireCopie(donnees);
  synchroniser(); // sans attendre : l'écran n'est jamais bloqué par le réseau
}

// ========== Les id ==========

// Un id unique qui commence par l'heure : trier par id = trier par ordre de création
function nouvelId() {
  const heure = Date.now().toString(16).padStart(12, "0");
  return `${heure.slice(0, 8)}-${heure.slice(8)}-7${crypto.randomUUID().slice(15)}`;
}

// Ligne de liste : l'id se déduit de la semaine et du produit. Si deux téléphones cochent
// le même article sans réseau, ils parlent donc de la même ligne, et il n'y a pas de doublon
function idLigne({ semaine, produitId }) {
  return semaine.replaceAll("-", "") + produitId.slice(8);
}

function enregistrerDans(table, objet) {
  const existe = lireCopie()[table].some((o) => o.id === objet.id);
  const propre = nettoyer(table, { ...objet, id: objet.id ?? nouvelId() });
  modifier(table, existe ? "modifier" : "ecrire", propre.id, propre);
  return propre;
}

const parNom = (a, b) => a.nom.localeCompare(b.nom, "fr");

const store = {
  UNITES: ["g", "kg", "ml", "cl", "L", "pièce", "tranche", "c. à soupe",
           "c. à café", "sachet", "paquet", "pack", "boîte", "barquette", "brique",
           "bouteille", "pot", "tube", "botte"],

  CATEGORIES: ["Entrée", "Plat", "Dessert", "Rapide", "Végétarien", "Viande",
               "Poisson", "Pâtes", "Gratin", "Soupe", "Salade", "Wraps/Fajitas",
               "Pizza & tartes", "Apéro dînatoire", "Repas d'été", "Repas d'hiver",
               "Thermomix", "Jow"],

  // --- Rayons ---
  async listerRayons() {
    return lireCopie().rayons.sort((a, b) => a.ordre - b.ordre);
  },

  // --- Produits ---
  async listerProduits() {
    return lireCopie().produits.sort(parNom);
  },
  async enregistrerProduit(produit) {
    return enregistrerDans("produits", produit);
  },
  // Les recettes qui contiennent ce produit
  async recettesAvecProduit(id) {
    return lireCopie().recettes.filter((r) => r.ingredients.some((i) => i.produitId === id));
  },
  async supprimerProduit(id) {
    // Sécurité : on refuse de supprimer un produit utilisé dans une recette
    const utilisees = await store.recettesAvecProduit(id);
    if (utilisees.length > 0) {
      throw new Error(`Ce produit est utilisé dans ${utilisees.map((r) => r.nom).join(", ")}.`);
    }
    modifier("produits", "supprimer", id);
  },

  // --- Recettes ---
  async listerRecettes() {
    return lireCopie().recettes.sort(parNom);
  },
  async enregistrerRecette(recette) {
    return enregistrerDans("recettes", recette);
  },
  // Ce qui disparaîtrait du planning en supprimant la recette (pour avertir avant)
  async impactSuppressionRecette(id) {
    const { planning } = lireCopie();
    const repas = planning.filter((e) => e.recetteId === id);
    const ids = repas.map((e) => e.id);
    const restesAVenir = planning.filter((e) => ids.includes(e.restesDe) && e.date >= aujourdhui());
    return { repas: repas.length, restesAVenir: restesAVenir.length };
  },
  async supprimerRecette(id) {
    if (lireCopie().planning.some((e) => e.recetteId === id && e.date >= aujourdhui())) {
      throw new Error("Cette recette est prévue dans le planning. Retire-la d'abord du planning.");
    }
    modifier("recettes", "supprimer", id); // efface aussi son historique et ses restes
  },

  // --- Planning ---
  // Une entrée = { id, date, repas ("midi"/"soir"), personnes, recetteId, restesDe }
  // Pour des restes : recetteId = null et restesDe = id de l'entrée d'origine
  async listerPlanning() {
    return lireCopie().planning;
  },
  async enregistrerEntree(entree) {
    return enregistrerDans("planning", entree);
  },
  async supprimerEntree(id) {
    modifier("planning", "supprimer", id); // retire aussi les restes qui en dépendaient
  },

  // --- Liste de courses ---
  // Une ligne mémorise ce qui ne se calcule pas : case cochée, marque, ajout manuel
  // { id, semaine, produitId, manuel, quantiteManuelle, marque, coche,
  //   quantiteAchetee, sansQuantiteAchetes }
  // Les deux derniers retiennent le besoin au moment où l'article a été coché :
  // si le besoin augmente ensuite, on sait combien il manque.
  async listerListe(semaine) {
    return lireCopie().liste.filter((l) => l.semaine === semaine);
  },
  async enregistrerLigne(ligne) {
    const propre = nettoyer("liste", { ...ligne, id: idLigne(ligne) });
    // Toujours "ecrire" : si quelqu'un a retiré la ligne entre-temps, la coche n'est pas perdue
    modifier("liste", "ecrire", propre.id, propre);
    return propre;
  },
  async supprimerLigne(id) {
    modifier("liste", "supprimer", id);
  },

  // --- Réservé à synchro.js et connexion.js ---
  aUneCopie() {
    return localStorage.getItem(CLE_COPIE) !== null;
  },
  envois: lireEnvois,
  retirerEnvois(numeros) {
    localStorage.setItem(CLE_ENVOIS, JSON.stringify(lireEnvois().filter((e) => !numeros.includes(e.numero))));
  },
  // Range dans la copie ce que Supabase vient d'envoyer. Répond vrai si quelque chose a changé.
  // receptions = [{ table, ids, objets }]. ids = null : la table entière a été relue
  recevoir(receptions) {
    const donnees = lireCopie();
    const avant = JSON.stringify(donnees);
    for (const { table, ids, objets } of receptions) {
      donnees[table] = ids ? donnees[table].filter((o) => !ids.includes(o.id)) : [];
      donnees[table].push(...objets.map((o) => nettoyer(table, o)));
    }
    // Ce qu'on a modifié ici et qui n'est pas encore envoyé reste affiché
    for (const envoi of lireEnvois()) appliquerEnvoi(donnees, envoi);
    ecrireCopie(donnees);
    return JSON.stringify(donnees) !== avant;
  },
  // À la déconnexion : rien ne reste sur le téléphone
  oublier() {
    localStorage.removeItem(CLE_COPIE);
    localStorage.removeItem(CLE_ENVOIS);
  },
};
