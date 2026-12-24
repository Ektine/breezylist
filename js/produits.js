// Page Produits : afficher, rechercher, ajouter, modifier, supprimer

let rayons = [];
let produits = [];
let produitEnCours = null; // le produit en cours de modification (null = nouveau produit)

const dialogueProduit = document.getElementById("dialogue-produit");
const formProduit = document.getElementById("form-produit");
const champs = formProduit.elements;

const dialogueRayon = document.getElementById("dialogue-rayon");
const rechercheRayon = document.getElementById("recherche-rayon");

// ========== Choix de l'unité et du rayon ==========

// Les unités sous forme de pastilles : un seul choix possible (boutons radio)
function afficherUnites() {
  document.getElementById("choix-unites").innerHTML = store.UNITES.map((unite) => `
    <label class="puce-case">
      <input type="radio" name="unite" value="${echapper(unite)}">
      <span>${echapper(unite)}</span>
    </label>`).join("");
}

// Un rayon qui a des sous-rayons ne se choisit pas lui-même : on choisit l'un d'eux
function sectionsDuRayon(rayon) {
  const enfants = rayons.filter((r) => r.parent === rayon.id);
  return enfants.length > 0 ? enfants : [rayon];
}

// "Épicerie salée › Conserves"
function nomCompletRayon(id) {
  const rayon = rayons.find((r) => r.id === id);
  if (!rayon) return "Choisir un rayon";
  const parent = rayons.find((r) => r.id === rayon.parent);
  return parent ? `${parent.nom} › ${rayon.nom}` : rayon.nom;
}

function choisirRayon(id) {
  champs.rayonId.value = id;
  document.getElementById("btn-choisir-rayon").textContent = nomCompletRayon(id);
}

function afficherChoixRayons() {
  const recherche = normaliser(rechercheRayon.value.trim());
  let html = "";
  for (const rayon of rayons.filter((r) => !r.parent)) {
    // Chercher "épicerie" montre aussi tous ses sous-rayons
    const sections = sectionsDuRayon(rayon).filter((s) =>
      normaliser(s.nom).includes(recherche) || normaliser(rayon.nom).includes(recherche));
    if (sections.length === 0) continue;
    if (sections[0] !== rayon) html += `<h4 class="sous-rayon">${echapper(rayon.nom)}</h4>`;
    html += sections.map((s) => `
      <button type="button" class="choix-rayon ${s.id === champs.rayonId.value ? "active" : ""}" data-id="${s.id}">
        ${echapper(s.nom)}
      </button>`).join("");
  }
  document.getElementById("choix-rayons").innerHTML = html || `<p class="vide">Aucun rayon trouvé.</p>`;
}

// Le HTML d'une ligne de produit
function ligneProduit(produit) {
  const details = [produit.unite, produit.marque].filter(Boolean).map(echapper).join(" · ");
  return `
    <div class="ligne-produit" data-id="${produit.id}">
      <button class="fiche-produit">
        <span><strong>${echapper(produit.nom)}</strong><small>${details}</small></span>
        <span>${produit.achat === "placard" ? "🏠" : ""}</span>
      </button>
      <button class="btn-favori" aria-label="Favori : ${echapper(produit.nom)}" aria-pressed="${Boolean(produit.favori)}">${produit.favori ? "★" : "☆"}</button>
    </div>`;
}

// Affiche les produits regroupés par rayon (et sous-rayon), filtrés par la recherche
function afficherProduits() {
  const recherche = normaliser(document.getElementById("recherche-produit").value);
  const visibles = produits.filter((p) => normaliser(p.nom).includes(recherche));
  let html = "";

  for (const rayon of rayons.filter((r) => !r.parent)) {
    const sections = sectionsDuRayon(rayon);
    let htmlRayon = "";

    for (const section of sections) {
      const produitsSection = visibles.filter((p) => p.rayonId === section.id);
      if (produitsSection.length === 0) continue; // on n'affiche pas les rayons vides
      if (section !== rayon) htmlRayon += `<h4 class="sous-rayon">${echapper(section.nom)}</h4>`;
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
    choisirRayon(produit.rayonId);
    champs.unite.value = produit.unite;
    champs.marque.value = produit.marque;
    champs.achat.value = produit.achat;
    champs.favori.checked = produit.favori;
  } else {
    champs.nom.value = nomPropose;
    choisirRayon(sectionsDuRayon(rayons[0])[0].id);
    champs.unite.value = store.UNITES[0];
  }
  ouvrirFenetre(dialogueProduit);
}

// --- Les événements (ce qui se passe quand on touche quelque chose) ---
document.getElementById("recherche-produit").addEventListener("input", afficherProduits);

document.getElementById("btn-ajouter-produit").addEventListener("click", () => ouvrirFormulaire(null));

document.getElementById("btn-choisir-rayon").addEventListener("click", () => {
  rechercheRayon.value = "";
  afficherChoixRayons();
  ouvrirFenetre(dialogueRayon);
  // Montre directement le rayon actuel, même s'il est en bas de la liste
  dialogueRayon.querySelector(".choix-rayon.active")?.scrollIntoView({ block: "center" });
});

rechercheRayon.addEventListener("input", afficherChoixRayons);

document.getElementById("choix-rayons").addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest(".choix-rayon");
  if (!bouton) return;
  choisirRayon(bouton.dataset.id);
  dialogueRayon.close();
});

// Un seul écouteur pour toute la liste : on regarde quelle ligne a été touchée
document.getElementById("liste-produits").addEventListener("click", async (evenement) => {
  const bouton = evenement.target.closest("button");
  if (!bouton) return;
  const produit = produits.find((p) => p.id === bouton.closest(".ligne-produit").dataset.id);
  if (!bouton.classList.contains("btn-favori")) return ouvrirFormulaire(produit);
  // ☆ / ★ : change le favori sans ouvrir la fiche
  await store.enregistrerProduit({ ...produit, favori: !produit.favori });
  await rechargerProduits();
});

formProduit.addEventListener("submit", async (evenement) => {
  evenement.preventDefault();

  // Changer l'unité ne convertit pas les quantités des recettes : on prévient avant
  if (produitEnCours && produitEnCours.unite !== champs.unite.value) {
    const concernees = await store.recettesAvecProduit(produitEnCours.id);
    if (concernees.length > 0) {
      const accord = await demander(
        `Changer l'unité (${produitEnCours.unite} → ${champs.unite.value}) ?`,
        "⚠️ Les quantités ne seront pas converties. Pense à les corriger dans : " +
        `${concernees.map((r) => r.nom).join(", ")}.`,
        { oui: "Changer" });
      if (!accord) return;
    }
  }

  const produitEnregistre = await store.enregistrerProduit({
    id: produitEnCours?.id,
    nom: champs.nom.value.trim(),
    rayonId: champs.rayonId.value,
    unite: champs.unite.value,
    marque: champs.marque.value.trim(),
    achat: champs.achat.value,
    favori: champs.favori.checked,
  });
  dialogueProduit.close();
  await rechargerProduits();
  if (rappelApresProduit) await rappelApresProduit(produitEnregistre);
});

document.getElementById("btn-supprimer-produit").addEventListener("click", async () => {
  const accord = await demander(`Supprimer « ${produitEnCours.nom} » ?`, "", { oui: "Supprimer", danger: true });
  if (!accord) return;
  try {
    await store.supprimerProduit(produitEnCours.id);
  } catch (erreur) {
    await informer("Suppression impossible", erreur.message); // ex. produit utilisé dans une recette
    return;
  }
  dialogueProduit.close();
  await rechargerProduits();
});

// Lancement de la page
async function initialiserProduits() {
  rayons = await store.listerRayons();
  afficherUnites();
  await rechargerProduits();
}