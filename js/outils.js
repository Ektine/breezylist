// Fonctions utilisées par plusieurs pages

// "Crème" devient "creme" : la recherche ignore les accents et les majuscules
function normaliser(texte) {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Empêche qu'un texte contenant du HTML (ex. "<b>") casse la page
function echapper(texte) {
  const div = document.createElement("div");
  div.textContent = texte;
  return div.innerHTML;
}

// ---------- Dates ----------
// Les dates sont stockées en texte "AAAA-MM-JJ" (ex. "2026-11-28") :
// c'est lisible, ça se trie dans le bon ordre et Supabase le comprendra.

function versISO(date) {
  const annee = date.getFullYear();
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${annee}-${mois}-${jour}`;
}

function depuisISO(texte) {
  const [annee, mois, jour] = texte.split("-").map(Number);
  return new Date(annee, mois - 1, jour);
}

function ajouterJours(texteISO, nombre) {
  const date = depuisISO(texteISO);
  date.setDate(date.getDate() + nombre);
  return versISO(date);
}

function aujourdhui() {
  return versISO(new Date());
}

// Nombre de jours entre deux dates
function ecartEnJours(isoDebut, isoFin) {
  return Math.round((depuisISO(isoFin) - depuisISO(isoDebut)) / 86400000);
}

// "samedi 28 nov." → "Samedi 28 nov."
function formatJour(iso) {
  const texte = depuisISO(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" });
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}

// "28 nov."
function formatCourt(iso) {
  return depuisISO(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}