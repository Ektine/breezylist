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
  if (nomPage === "planning") rechargerPlanning();
  if (nomPage === "liste") rechargerListe();
}

// Quand on touche un onglet, on affiche sa page
onglets.forEach((onglet) => {
  onglet.addEventListener("click", () => afficherPage(onglet.dataset.page));
});

// Au démarrage, on rouvre le dernier onglet utilisé (ou le planning par défaut)
afficherPage(localStorage.getItem("ongletActif") || "planning");

initialiserProduits();
initialiserRecettes();