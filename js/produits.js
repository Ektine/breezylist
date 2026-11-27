// Page Produits : afficher, rechercher, ajouter, modifier, supprimer

let rayons = [];
let produits = [];
let produitEnCours = null; // le produit en cours de modification (null = nouveau produit)

const dialogueProduit = document.getElementById("dialogue-produit");
const formProduit = document.getElementById("form-produit");
const champs = formProduit.elements;

// "Crème" devient "creme" : la recherche ignore les accents et les majuscules
function normaliser(texte) {
  return texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

// Empêche qu'un nom contenant du HTML (ex. "<b>") casse la page
function echapper(texte) {
  const div = document.createElement("div");
  div.textContent = texte;
  return div.innerHTML;
}

// Remplit les listes déroulantes Rayon et Unité du formulaire
function remplirMenusDeroulants() {
  champs.rayonId.innerHTML = "";
  for (const rayon of rayons.filter((r) => !r.parent)) {
    const enfants = rayons.filter((r) => r.parent === rayon.id);
    if (enfants.length === 0) {
      champs.rayonId.add(new Option(rayon.nom, rayon.id));
    } else {
      // Rayon avec sous-rayons : on les regroupe sous un titre
      const groupe = document.createElement("optgroup");
      groupe.label = rayon.nom;
      enfants.forEach((enfant) => groupe.appendChild(new Option(enfant.nom, enfant.id)));
      champs.rayonId.appendChild(groupe);
    }
  }
  champs.unite.innerHTML = "";
  store.UNITES.forEach((unite) => champs.unite.add(new Option(unite, unite)));
}

// Le HTML d'une ligne de produit
function ligneProduit(produit) {
  const details = [produit.unite, produit.marque].filter(Boolean).map(echapper).join(" · ");
  const badges = (produit.toujoursEnStock ? "🏠" : "") + (produit.courant ? "⭐" : "");
  return `
    <button class="ligne-produit" data-id="${produit.id}">
      <span><strong>${echapper(produit.nom)}</strong><small>${details}</small></span>
      <span class="badges">${badges}</span>
    </button>`;
}

// Affiche les produits regroupés par rayon (et sous-rayon), filtrés par la recherche
function afficherProduits() {
  const recherche = normaliser(document.getElementById("recherche-produit").value);
  const visibles = produits.filter((p) => normaliser(p.nom).includes(recherche));
  let html = "";

  for (const rayon of rayons.filter((r) => !r.parent)) {
    const enfants = rayons.filter((r) => r.parent === rayon.id);
    const sections = enfants.length > 0 ? enfants : [rayon];
    let htmlRayon = "";

    for (const section of sections) {
      const produitsSection = visibles.filter((p) => p.rayonId === section.id);
      if (produitsSection.length === 0) continue; // on n'affiche pas les rayons vides
      if (enfants.length > 0) htmlRayon += `<h4 class="sous-rayon">${echapper(section.nom)}</h4>`;
      htmlRayon += produitsSection.map(ligneProduit).join("");
    }
    if (htmlRayon) html += `<h3 class="rayon">${echapper(rayon.nom)}</h3>${htmlRayon}`;
  }

  document.getElementById("liste-produits").innerHTML =
    html || `<p class="vide">Aucun produit trouvé.</p>`;
}

async function rechargerProduits() {
  produits = await store.listerProduits();
  afficherProduits();
}

// Ouvre le formulaire : vide pour un nouveau produit, pré-rempli pour une modification
function ouvrirFormulaire(produit) {
  produitEnCours = produit;
  formProduit.reset();
  document.getElementById("titre-dialogue-produit").textContent =
    produit ? "Modifier le produit" : "Nouveau produit";
  document.getElementById("btn-supprimer-produit").hidden = !produit;

  if (produit) {
    champs.nom.value = produit.nom;
    champs.rayonId.value = produit.rayonId;
    champs.unite.value = produit.unite;
    champs.marque.value = produit.marque;
    champs.toujoursEnStock.checked = produit.toujoursEnStock;
    champs.courant.checked = produit.courant;
  }
  dialogueProduit.showModal();
}

// --- Les événements (ce qui se passe quand on touche quelque chose) ---

document.getElementById("recherche-produit").addEventListener("input", afficherProduits);

document.getElementById("btn-ajouter-produit").addEventListener("click", () => ouvrirFormulaire(null));

document.getElementById("btn-annuler-produit").addEventListener("click", () => dialogueProduit.close());

// Un seul écouteur pour toute la liste : on regarde quelle ligne a été touchée
document.getElementById("liste-produits").addEventListener("click", (evenement) => {
  const ligne = evenement.target.closest(".ligne-produit");
  if (ligne) ouvrirFormulaire(produits.find((p) => p.id === ligne.dataset.id));
});

formProduit.addEventListener("submit", async (evenement) => {
  evenement.preventDefault(); // empêche le rechargement de la page
  await store.enregistrerProduit({
    id: produitEnCours?.id, // undefined pour un nouveau produit
    nom: champs.nom.value.trim(),
    rayonId: champs.rayonId.value,
    unite: champs.unite.value,
    marque: champs.marque.value.trim(),
    toujoursEnStock: champs.toujoursEnStock.checked,
    courant: champs.courant.checked,
  });
  dialogueProduit.close();
  await rechargerProduits();
});

document.getElementById("btn-supprimer-produit").addEventListener("click", async () => {
  if (!confirm(`Supprimer « ${produitEnCours.nom} » ?`)) return;
  await store.supprimerProduit(produitEnCours.id);
  dialogueProduit.close();
  await rechargerProduits();
});

// Lancement de la page
async function initialiserProduits() {
  rayons = await store.listerRayons();
  remplirMenusDeroulants();
  await rechargerProduits();
}