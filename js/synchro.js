// Échanges avec Supabase : envoyer nos modifications, recevoir celles des autres.
// Une synchronisation = 1. vider la file des envois, 2. relire ce qui a changé.

const PAUSE_ENTRE_ESSAIS = 15000; // sans réseau, on réessaie toutes les 15 secondes
const LIGNES_PAR_PAGE = 1000;     // Supabase n'en donne pas plus à la fois
const JOURS_DE_LISTE = 182;       // les listes de courses plus vieilles restent dans Supabase

let synchroActive = false;
let synchroEnCours = null; // la synchronisation en cours (une seule à la fois)
let encoreUneFois = false; // quelque chose est arrivé pendant qu'elle tournait
let toutRelire = true;     // faux : on relit seulement les lignes notées dans aRelire
let aRelire = new Map();   // table → id des lignes à relire
let canal = null;          // la liaison qui nous prévient en direct
let minuterie = null;
let attenteRelecture = null;

// Panne passagère (réseau, serveur, connexion à renouveler) : on garde tout et on réessaiera
class PannePassagere extends Error {}

function signalerHorsLigne(horsLigne) {
  document.getElementById("hors-ligne").hidden = !horsLigne;
}

// ========== Traduction : rayonId (appli) ↔ rayon_id (Supabase) ==========

function versSupabase({ objet, modifieLe }) {
  const ligne = { modifie_le: modifieLe };
  for (const champ in objet) ligne[champ.replace(/[A-Z]/g, (l) => "_" + l.toLowerCase())] = objet[champ];
  return ligne;
}

function depuisSupabase(ligne) {
  const objet = {};
  for (const colonne in ligne) objet[colonne.replace(/_([a-z])/g, (_, l) => l.toUpperCase())] = ligne[colonne];
  return objet;
}

// ========== 1. Envoyer ==========

// Répond vrai si c'est accepté, faux si Supabase refuse pour de bon
async function accepte(requete) {
  const { error: erreur, status } = await requete;
  if (!erreur) return true;
  const refus = status >= 400 && status < 500 && ![401, 404, 408, 429].includes(status);
  if (!refus) throw new PannePassagere(erreur.message);
  console.warn("Modification refusée :", erreur);
  return false;
}

function envoyerLot(lot) {
  const { table, action, id } = lot[0];
  const acces = clientSupabase.from(table);
  if (action === "supprimer") return accepte(acces.delete().eq("id", id));
  if (action === "modifier") return accepte(acces.update(versSupabase(lot[0])).eq("id", id));
  // Si la même ligne est écrite plusieurs fois, seule la dernière version compte
  const dernieres = new Map(lot.map((envoi) => [envoi.id, versSupabase(envoi)]));
  return accepte(acces.upsert([...dernieres.values()]));
}

// Les "ecrire" qui se suivent dans une même table partent ensemble (ex. « Courses terminées »)
function prochainLot(envois) {
  const [premier] = envois;
  if (premier.action !== "ecrire") return [premier];
  const fin = envois.findIndex((e) => e.table !== premier.table || e.action !== "ecrire");
  return envois.slice(0, fin === -1 ? 200 : Math.min(fin, 200));
}

async function envoyerTout() {
  let refus = 0;
  while (synchroActive && store.envois().length > 0) {
    const lot = prochainLot(store.envois());
    if (!(await envoyerLot(lot))) {
      // Un seul mauvais envoi fait refuser tout le lot : on les reprend un par un
      for (const envoi of lot) {
        if (lot.length === 1 || !(await envoyerLot([envoi]))) refus++;
      }
      toutRelire = true;
    }
    store.retirerEnvois(lot.map((e) => e.numero));
    // On relit ces lignes : si quelqu'un les a modifiées après nous, c'est sa version qui compte
    lot.forEach((e) => noterARelire(e.table, e.id));
  }
  return refus;
}

// ========== 2. Recevoir ==========

function noterARelire(table, id) {
  if (!aRelire.has(table)) aRelire.set(table, new Set());
  aRelire.get(table).add(id);
}

async function lire(requete) {
  const { data: lignes, error: erreur } = await requete;
  if (erreur) throw new PannePassagere(erreur.message);
  return lignes.map(depuisSupabase);
}

async function lireTable(table) {
  const objets = [];
  while (true) {
    let requete = clientSupabase.from(table).select("*").order("id")
      .range(objets.length, objets.length + LIGNES_PAR_PAGE - 1);
    if (table === "liste") requete = requete.gte("semaine", ajouterJours(aujourdhui(), -JOURS_DE_LISTE));
    const page = await lire(requete);
    objets.push(...page);
    if (page.length < LIGNES_PAR_PAGE) return { table, ids: null, objets };
  }
}

async function recevoirChangements() {
  const demandes = aRelire;
  aRelire = new Map();
  const tout = toutRelire || [...demandes.values()].some((ids) => ids.size > 100);
  toutRelire = false;
  if (!tout && demandes.size === 0) return;
  try {
    const receptions = await Promise.all(tout
      ? TABLES.map(lireTable)
      : [...demandes].map(async ([table, ids]) => ({
          table,
          ids: [...ids],
          objets: await lire(clientSupabase.from(table).select("*").in("id", [...ids])),
        })));
    // Une ligne demandée mais absente de la réponse a été supprimée : recevoir() l'enlève
    if (synchroActive && store.recevoir(receptions)) rafraichirPages(); // dans app.js
  } catch (erreur) {
    toutRelire = true; // on ne sait plus où on en est : on relira tout
    throw erreur;
  }
}

// ========== Quand synchroniser ? ==========

function synchroniser({ tout = false } = {}) {
  if (tout) toutRelire = true;
  if (!synchroActive) return Promise.resolve();
  encoreUneFois = true;
  synchroEnCours ??= lancerSynchro();
  return synchroEnCours;
}

async function lancerSynchro() {
  let refus = 0;
  try {
    while (encoreUneFois && synchroActive) {
      encoreUneFois = false;
      refus += await envoyerTout();
      await recevoirChangements();
    }
    signalerHorsLigne(false);
  } catch (erreur) {
    if (!(erreur instanceof PannePassagere)) console.error(erreur);
    signalerHorsLigne(synchroActive); // la minuterie réessaiera
  } finally {
    synchroEnCours = null;
  }
  if (refus > 0 && synchroActive && !document.querySelector("dialog[open]")) {
    informer("Modification non enregistrée",
      "Quelqu'un a sûrement supprimé entre-temps la recette, le plat ou le produit concerné.");
  }
}

// Un autre téléphone a changé quelque chose. On attend un instant pour regrouper les demandes
function changementRecu({ table, new: nouveau, old: ancien }) {
  noterARelire(table, nouveau?.id ?? ancien?.id);
  clearTimeout(attenteRelecture);
  attenteRelecture = setTimeout(synchroniser, 150);
}

async function ouvrirCanal() {
  const ancien = canal;
  canal = clientSupabase.channel("famille-" + crypto.randomUUID())
    .on("postgres_changes", { event: "*", schema: "public" }, changementRecu)
    // À chaque (re)connexion, on relit tout : on a pu manquer des changements
    .subscribe((statut) => { if (statut === "SUBSCRIBED") synchroniser({ tout: true }); });
  if (ancien) await clientSupabase.removeChannel(ancien);
}

const canalOuvert = () => canal?.state === "joined" && clientSupabase.realtime.isConnected();

function demarrerSynchro() {
  if (synchroActive) return;
  synchroActive = true;
  toutRelire = true;
  ouvrirCanal();
  minuterie = setInterval(() => {
    if (document.visibilityState !== "visible") return;
    const horsLigne = !document.getElementById("hors-ligne").hidden;
    if (!canalOuvert()) synchroniser({ tout: true }); // pas prévenus en direct : on va voir
    else if (horsLigne || store.envois().length > 0) synchroniser();
  }, PAUSE_ENTRE_ESSAIS);
  return synchroniser();
}

function arreterSynchro() {
  synchroActive = false;
  clearInterval(minuterie);
  clearTimeout(attenteRelecture);
  if (canal) clientSupabase.removeChannel(canal);
  canal = null;
  signalerHorsLigne(false);
}

// Appli rouverte ou réseau revenu : Android coupe souvent la liaison en arrière-plan
function reprendreSynchro() {
  if (!synchroActive || document.visibilityState !== "visible") return;
  if (!canalOuvert()) ouvrirCanal();
  synchroniser({ tout: true });
}

document.addEventListener("visibilitychange", reprendreSynchro);
window.addEventListener("online", reprendreSynchro);
window.addEventListener("offline", () => signalerHorsLigne(synchroActive));
