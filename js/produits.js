// Page Produits : afficher, rechercher, ajouter, modifier, supprimer

let rayons = [];
let produits = [];
let produitEnCours = null; // le produit en cours de modification (null = nouveau produit)

const dialogueProduit = document.getElementById("dialogue-produit");
const formProduit = document.getElementById("form-produit");
const champs = formProduit.elements;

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
  const badges = { recette: "", regulier: "⭐", placard: "🏠" }[produit.achat];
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

let rappelApresProduit = null; // fonction à appeler après l'enregistrement (ou null)

// Ouvre le formulaire : vide pour un nouveau produit, pré-rempli pour une modification
function ouvrirFormulaire(produit, nomPropose = "", quandEnregistre = null) {
  produitEnCours = produit;
  rappelApresProduit = quandEnregistre;
  formProduit.reset();
  document.getElementById("titre-dialogue-produit").textContent =
    produit ? "Modifier le produit" : "Nouveau produit";
  document.getElementById("btn-supprimer-produit").hidden = !produit;

  if (produit) {
    champs.nom.value = produit.nom;
    champs.rayonId.value = produit.rayonId;
    champs.unite.value = produit.unite;
    champs.marque.value = produit.marque;
    champs.achat.value = produit.achat;
  } else {
    champs.nom.value = nomPropose;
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
  evenement.preventDefault();

  // Changer l'unité ne convertit pas les quantités des recettes : on prévient avant
  if (produitEnCours && produitEnCours.unite !== champs.unite.value) {
    const concernees = await store.recettesAvecProduit(produitEnCours.id);
    if (concernees.length > 0) {
      const message =
        `⚠️ Changer l'unité de « ${produitEnCours.nom} » (${produitEnCours.unite} → ${champs.unite.value}) ?\n\n` +
        "Les quantités ne seront pas converties. Pense à les corriger dans : " +
        `${concernees.map((r) => r.nom).join(", ")}.`;
      if (!confirm(message)) return;
    }
  }

  const produitEnregistre = await store.enregistrerProduit({
    id: produitEnCours?.id,
    nom: champs.nom.value.trim(),
    rayonId: champs.rayonId.value,
    unite: champs.unite.value,
    marque: champs.marque.value.trim(),
    achat: champs.achat.value,
  });
  dialogueProduit.close();
  await rechargerProduits();
  if (rappelApresProduit) await rappelApresProduit(produitEnregistre);
});

document.getElementById("btn-supprimer-produit").addEventListener("click", async () => {
  if (!confirm(`Supprimer « ${produitEnCours.nom} » ?`)) return;
  try {
    await store.supprimerProduit(produitEnCours.id);
  } catch (erreur) {
    alert(erreur.message); // ex. produit utilisé dans une recette
    return;
  }
  dialogueProduit.close();
  await rechargerProduits();
});

// Lancement de la page
async function initialiserProduits() {
  rayons = await store.listerRayons();
  remplirMenusDeroulants();
  await rechargerProduits();
}