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

// Appelé par connexion.js dès que quelqu'un est connecté
function ouvrirAppli() {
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
