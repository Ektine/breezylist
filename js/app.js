// Titre affiché dans le bandeau pour chaque page
const TITRES = {
  planning: "Planning de la semaine",
  liste: "Liste de courses",
  recettes: "Recettes",
  produits: "Produits",
};

const onglets = document.querySelectorAll(".onglet");
const pages = document.querySelectorAll(".page");
const titrePage = document.getElementById("titre-page");

// Affiche une page et met en surbrillance l'onglet correspondant
function afficherPage(nomPage) {
  pages.forEach((page) => page.classList.toggle("active", page.id === nomPage));
  onglets.forEach((onglet) => onglet.classList.toggle("active", onglet.dataset.page === nomPage));
  titrePage.textContent = TITRES[nomPage];
  localStorage.setItem("ongletActif", nomPage); // mémorise le dernier onglet ouvert
  actualiserSemaine();
  if (nomPage === "planning") rechargerPlanning();
  if (nomPage === "liste") rechargerListe();
}

// Quand on touche un onglet, on affiche sa page
onglets.forEach((onglet) => {
  onglet.addEventListener("click", () => afficherPage(onglet.dataset.page));
});

// Quand on revient sur l'appli (téléphone rallumé, autre appli fermée), on rafraîchit la page.
// Sauf si une fenêtre est ouverte, pour ne pas changer de semaine en pleine saisie
document.addEventListener("visibilitychange", () => {
  if (!estConnecte() || document.visibilityState !== "visible" || document.querySelector("dialog[open]")) return;
  afficherPage(document.querySelector(".page.active").id);
});

// Réaffiche tout quand des changements arrivent des autres téléphones (appelé par synchro.js)
let rafraichirPlusTard = false;
async function rafraichirPages() {
  // On ne touche à rien pendant une saisie : ce sera fait à la fermeture de la fenêtre
  rafraichirPlusTard = Boolean(document.querySelector("dialog[open]"));
  if (rafraichirPlusTard) return;
  // Un article est en train de glisser vers le chariot : on le laisse finir
  if (document.querySelector(".part-chariot")) return setTimeout(rafraichirPages, 500);
  await initialiserProduits();
  await rechargerRecettes();
  await rechargerPlanning();
  await rechargerListe();
}
document.querySelectorAll("dialog").forEach((dialogue) =>
  dialogue.addEventListener("close", () => { if (rafraichirPlusTard) rafraichirPages(); }));

// Appelé par connexion.js dès que quelqu'un est connecté
async function ouvrirAppli() {
  const synchro = demarrerSynchro();
  // Première ouverture sur ce téléphone : il n'y a encore rien à afficher
  document.body.classList.toggle("chargement", !store.aUneCopie());
  if (!store.aUneCopie()) {
    await synchro;
    while (!store.aUneCopie() && estConnecte()) await new Promise((suite) => setTimeout(suite, 500));
    document.body.classList.remove("chargement");
    if (!estConnecte()) return;
  }
  // On rouvre le dernier onglet utilisé (ou le planning par défaut)
  afficherPage(localStorage.getItem("ongletActif") || "planning");
  initialiserProduits();
  initialiserRecettes();
}

demarrerConnexion();

// Installe le service worker, qui permet d'ouvrir l'appli sans réseau (voir sw.js)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js")
    .catch((erreur) => console.warn("Hors ligne indisponible :", erreur));
}
