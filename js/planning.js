// Page Planning : la semaine de repas, du samedi au vendredi

const JOUR_DEBUT_SEMAINE = 6; // 0 = dimanche, 1 = lundi… 6 = samedi (courses le vendredi soir)
const PERSONNES_PAR_DEFAUT = 3;
const JOURS_AVANT_RESUGGESTION = 21; // 🎲 évite les recettes mangées ces 3 dernières semaines

let entrees = [];          // tout le planning (historique compris)
let recettesPlanning = []; // les recettes, pour les noms et le choix
let caseEnCours = null;    // { date, repas } de la case où l'on ajoute un plat
let entreeEnCours = null;  // l'entrée en cours de modification
let suggestionId = null;   // la recette proposée par 🎲

const dialogueAjout = document.getElementById("dialogue-ajout-repas");
const dialogueModif = document.getElementById("dialogue-modif-repas");

// Le samedi qui commence la semaine contenant la date donnée
function calculerDebutSemaine(iso) {
  const recul = (depuisISO(iso).getDay() - JOUR_DEBUT_SEMAINE + 7) % 7;
  return ajouterJours(iso, -recul);
}

// "+1 jour" : le vendredi, on ouvre directement la semaine qui commence le lendemain
const calculerSemaineParDefaut = () => calculerDebutSemaine(ajouterJours(aujourdhui(), 1));
let semaineParDefaut = calculerSemaineParDefaut();
let debutSemaine = semaineParDefaut;

// Si l'appli est restée ouverte plusieurs jours, on passe à la nouvelle semaine.
// Sinon on ne touche à rien : l'utilisateur a pu choisir une autre semaine avec ◀ ▶
function actualiserSemaine() {
  const nouvelle = calculerSemaineParDefaut();
  if (nouvelle === semaineParDefaut) return;
  semaineParDefaut = nouvelle;
  debutSemaine = nouvelle;
}

// ========== Petites fonctions utiles ==========

function nomRecette(id) {
  return recettesPlanning.find((r) => r.id === id)?.nom ?? "Recette supprimée";
}

// Pour des restes, la recette est celle de l'entrée d'origine
function recetteDeLEntree(entree) {
  if (!entree.restesDe) return entree.recetteId;
  return entrees.find((e) => e.id === entree.restesDe)?.recetteId;
}

const nomRepas = (repas) => (repas === "midi" ? "midi" : "soir");

// Clé de tri chronologique : le midi passe avant le soir d'un même jour
const cleChrono = (e) => e.date + (e.repas === "soir" ? "2" : "1");

function derniereFois(recetteId) {
  const dates = entrees
    .filter((e) => !e.restesDe && e.recetteId === recetteId && e.date < aujourdhui())
    .map((e) => e.date)
    .sort();
  return dates.length ? dates[dates.length - 1] : null;
}

function texteDerniereFois(recetteId) {
  const date = derniereFois(recetteId);
  if (!date) return "Jamais cuisinée";
  const jours = ecartEnJours(date, aujourdhui());
  if (jours < 14) return `Pas mangé depuis ${jours} jour${jours > 1 ? "s" : ""}`;
  return `Pas mangé depuis ${Math.floor(jours / 7)} semaines`;
}

// ========== Affichage de la semaine ==========

function puceEntree(entree) {
  const nom = echapper(nomRecette(recetteDeLEntree(entree)));
  return `
    <button class="puce-repas ${entree.restesDe ? "restes" : ""}" data-id="${entree.id}">
      ${entree.restesDe ? "♻️ " : ""}${nom} <small>${entree.personnes} p.</small>
    </button>`;
}

function afficherSemaine() {
  const finSemaine = ajouterJours(debutSemaine, 6);
  document.getElementById("titre-semaine").textContent =
    `${formatCourt(debutSemaine)} → ${formatCourt(finSemaine)}`;

  let html = "";
  for (let i = 0; i < 7; i++) {
    const date = ajouterJours(debutSemaine, i);
    const lignes = ["midi", "soir"].map((repas) => {
      const plats = entrees
        .filter((e) => e.date === date && e.repas === repas)
        .map(puceEntree)
        .join("");
      return `
        <div class="ligne-repas">
          <span class="nom-repas">${repas === "midi" ? "☀️ Midi" : "🌙 Soir"}</span>
          <div class="contenu-repas">
            ${plats}
            <button class="btn-ajout-repas" data-date="${date}" data-repas="${repas}" aria-label="Ajouter un plat">＋</button>
          </div>
        </div>`;
    }).join("");

    html += `
      <div class="carte-jour ${date === aujourdhui() ? "aujourdhui" : ""}">
        <h3>${formatJour(date)}</h3>
        ${lignes}
      </div>`;
  }
  document.getElementById("jours-planning").innerHTML = html;
}

async function rechargerPlanning() {
  entrees = await store.listerPlanning();
  recettesPlanning = await store.listerRecettes();
  afficherSemaine();
}

// ========== Fenêtre "Ajouter un plat" ==========

function boutonChoix(recette, estSuggestion) {
  return `
    <button type="button" class="choix-recette ${estSuggestion ? "suggere" : ""}" data-id="${recette.id}">
      <strong>${estSuggestion ? "🎲 " : ""}${echapper(recette.nom)}</strong>
      <small>${texteDerniereFois(recette.id)}</small>
    </button>`;
}

function afficherChoixRecettes() {
  const recherche = normaliser(document.getElementById("recherche-repas").value);
  const suggestion = recettesPlanning.find((r) => r.id === suggestionId);
  const autres = recettesPlanning.filter(
    (r) => r.id !== suggestionId && normaliser(r.nom).includes(recherche));

  const html = (suggestion ? boutonChoix(suggestion, true) : "") +
               autres.map((r) => boutonChoix(r, false)).join("");
  document.getElementById("choix-recettes").innerHTML =
    html || `<p class="vide">Aucune recette. Crée-en dans l'onglet Recettes.</p>`;
}

// Les plats cuisinés dans les 7 jours qui précèdent la case
function afficherChoixRestes() {
  const limite = ajouterJours(caseEnCours.date, -7);
  const cleCase = cleChrono(caseEnCours);
  const possibles = entrees
    .filter((e) => !e.restesDe && e.date >= limite && cleChrono(e) < cleCase)
    .sort((a, b) => cleChrono(b).localeCompare(cleChrono(a))); // le plus récent d'abord

  document.getElementById("choix-restes").innerHTML = possibles.map((e) => `
    <button type="button" class="choix-recette" data-id="${e.id}">
      <strong>♻️ ${echapper(nomRecette(e.recetteId))}</strong>
      <small>Cuisiné ${formatJour(e.date).toLowerCase()} ${nomRepas(e.repas)} pour ${e.personnes} p.</small>
    </button>`).join("") ||
    `<p class="vide">Aucun plat cuisiné dans les 7 jours précédents.</p>`;
}

function changerMode(mode) {
  document.querySelectorAll(".onglets-ajout .puce")
    .forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  document.getElementById("zone-recette").hidden = mode !== "recette";
  document.getElementById("zone-restes").hidden = mode !== "restes";
  if (mode === "recette") afficherChoixRecettes();
  else afficherChoixRestes();
}

function ouvrirAjout(date, repas) {
  caseEnCours = { date, repas };
  suggestionId = null;
  document.getElementById("titre-ajout-repas").textContent =
    `${formatJour(date)} · ${repas === "midi" ? "Midi" : "Soir"}`;
  document.getElementById("personnes-ajout").value = PERSONNES_PAR_DEFAUT;
  document.getElementById("recherche-repas").value = "";
  changerMode("recette");
  dialogueAjout.showModal();
}

// 🎲 Une recette au hasard : pas déjà dans la semaine, et pas mangée récemment si possible
function tirerSuggestion() {
  const finSemaine = ajouterJours(debutSemaine, 6);
  const dansLaSemaine = entrees
    .filter((e) => e.date >= debutSemaine && e.date <= finSemaine)
    .map(recetteDeLEntree);
  const limite = ajouterJours(aujourdhui(), -JOURS_AVANT_RESUGGESTION);

  let candidates = recettesPlanning.filter((r) => !dansLaSemaine.includes(r.id) && r.id !== suggestionId);
  const pasRecentes = candidates.filter((r) => {
    const date = derniereFois(r.id);
    return !date || date < limite;
  });
  if (pasRecentes.length > 0) candidates = pasRecentes;
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)].id;
}

async function ajouterEntree(complement) {
  const personnes = Number(document.getElementById("personnes-ajout").value) || PERSONNES_PAR_DEFAUT;
  await store.enregistrerEntree({ date: caseEnCours.date, repas: caseEnCours.repas, personnes, ...complement });
  dialogueAjout.close();
  await rechargerPlanning();
}

// ========== Fenêtre "Modifier un plat" ==========

function ouvrirModif(entree) {
  entreeEnCours = entree;
  document.getElementById("titre-modif-repas").textContent =
    (entree.restesDe ? "♻️ " : "") + nomRecette(recetteDeLEntree(entree));
  document.getElementById("personnes-modif").value = entree.personnes;

  let info = `${formatJour(entree.date)} · ${entree.repas === "midi" ? "Midi" : "Soir"}`;
  if (entree.restesDe) {
    const origine = entrees.find((e) => e.id === entree.restesDe);
    if (origine) info += ` — restes du ${formatJour(origine.date).toLowerCase()} ${nomRepas(origine.repas)}`;
  }
  const restes = entrees.filter((e) => e.restesDe === entree.id);
  if (restes.length > 0) {
    info += ` — ♻️ restes prévus : ` + restes
      .map((r) => `${formatJour(r.date).toLowerCase()} ${nomRepas(r.repas)} (${r.personnes} p.)`)
      .join(", ");
  }
  document.getElementById("info-modif-repas").textContent = info;
  dialogueModif.showModal();
}

// ========== Événements ==========

document.getElementById("semaine-precedente").addEventListener("click", () => {
  debutSemaine = ajouterJours(debutSemaine, -7);
  afficherSemaine();
});
document.getElementById("semaine-suivante").addEventListener("click", () => {
  debutSemaine = ajouterJours(debutSemaine, 7);
  afficherSemaine();
});

document.getElementById("jours-planning").addEventListener("click", (evenement) => {
  const boutonAjout = evenement.target.closest(".btn-ajout-repas");
  if (boutonAjout) return ouvrirAjout(boutonAjout.dataset.date, boutonAjout.dataset.repas);
  const puce = evenement.target.closest(".puce-repas");
  if (puce) ouvrirModif(entrees.find((e) => e.id === puce.dataset.id));
});

document.querySelector(".onglets-ajout").addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest(".puce");
  if (bouton) changerMode(bouton.dataset.mode);
});

document.getElementById("recherche-repas").addEventListener("input", afficherChoixRecettes);

document.getElementById("btn-inspire").addEventListener("click", () => {
  if (recettesPlanning.length === 0) return alert("Ajoute d'abord quelques recettes !");
  const nouvelleSuggestion = tirerSuggestion();
  if (!nouvelleSuggestion) {
    return alert(suggestionId
      ? "Pas d'autre idée : toutes les autres recettes sont déjà prévues cette semaine."
      : "Toutes tes recettes sont déjà prévues cette semaine !");
  }
  suggestionId = nouvelleSuggestion;
  document.getElementById("recherche-repas").value = "";
  afficherChoixRecettes();
  document.getElementById("choix-recettes").scrollTop = 0;
});

document.getElementById("choix-recettes").addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest(".choix-recette");
  if (bouton) ajouterEntree({ recetteId: bouton.dataset.id, restesDe: null });
});

document.getElementById("choix-restes").addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest(".choix-recette");
  if (bouton) ajouterEntree({ recetteId: null, restesDe: bouton.dataset.id });
});

document.getElementById("btn-fermer-ajout").addEventListener("click", () => dialogueAjout.close());
document.getElementById("btn-annuler-modif").addEventListener("click", () => dialogueModif.close());

document.getElementById("btn-enregistrer-modif").addEventListener("click", async () => {
  const personnes = Number(document.getElementById("personnes-modif").value) || PERSONNES_PAR_DEFAUT;
  await store.enregistrerEntree({ ...entreeEnCours, personnes });
  dialogueModif.close();
  await rechargerPlanning();
});

document.getElementById("btn-supprimer-repas").addEventListener("click", async () => {
  const aDesRestes = entrees.some((e) => e.restesDe === entreeEnCours.id);
  const message = aDesRestes
    ? "Retirer ce plat ? Les restes prévus seront aussi retirés."
    : "Retirer ce plat du planning ?";
  if (!confirm(message)) return;
  await store.supprimerEntree(entreeEnCours.id);
  dialogueModif.close();
  await rechargerPlanning();
});