// Page Recettes : une recette = un "conteneur de produits"

let recettes = [];
let recetteEnCours = null;     // null = nouvelle recette
let ingredientsEnCours = [];   // [{ produitId, quantite }] pendant la modification
let produitsCatalogue = [];    // tous les produits, pour la recherche d'ingrédients
let filtreCategorie = "";      // "" = toutes les catégories

const dialogueRecette = document.getElementById("dialogue-recette");
const formRecette = document.getElementById("form-recette");
const champsRecette = formRecette.elements;
const rechercheIngredient = document.getElementById("recherche-ingredient");
const suggestions = document.getElementById("suggestions-ingredient");

// ========== Liste des recettes ==========

// Trouve le premier lien web dans un texte (ou null)
function premierLien(texte) {
  const trouve = texte.match(/https?:\/\/[^\s"<>]+/);
  return trouve ? trouve[0] : null;
}

function carteRecette(recette) {
  const lien = premierLien(recette.notes || "");
  const tags = recette.categories.map((c) => `<span class="tag">${echapper(c)}</span>`).join("");
  return `
    <div class="carte-recette" data-id="${recette.id}">
      <strong>${echapper(recette.nom)}</strong>
      <small>${recette.portions} pers. · ${recette.ingredients.length} produit(s)</small>
      <div class="tags">${tags}</div>
      ${lien ? `<a href="${echapper(lien)}" target="_blank" rel="noopener">🔗 Voir la recette</a>` : ""}
    </div>`;
}

function afficherFiltres() {
  document.getElementById("filtres-recettes").innerHTML = ["", ...store.CATEGORIES]
    .map((c) => `<button class="puce ${c === filtreCategorie ? "active" : ""}" data-categorie="${echapper(c)}">
                   ${c ? echapper(c) : "Toutes"}</button>`)
    .join("");
}

function afficherRecettes() {
  const recherche = normaliser(document.getElementById("recherche-recette").value);
  const visibles = recettes.filter((r) =>
    normaliser(r.nom).includes(recherche) &&
    (!filtreCategorie || r.categories.includes(filtreCategorie)));

  const messageVide = recettes.length
    ? "Aucune recette trouvée."
    : "Aucune recette pour l'instant.<br>Touche « ＋ Ajouter » pour créer la première !";
  document.getElementById("liste-recettes").innerHTML =
    visibles.map(carteRecette).join("") || `<p class="vide">${messageVide}</p>`;
}

async function rechargerRecettes() {
  recettes = await store.listerRecettes();
  afficherRecettes();
}

// ========== Formulaire d'une recette ==========

function afficherCasesCategories(selection) {
  document.getElementById("categories-recette").innerHTML = store.CATEGORIES.map((c) => `
    <label class="puce-case">
      <input type="checkbox" name="categorie" value="${echapper(c)}" ${selection.includes(c) ? "checked" : ""}>
      <span>${echapper(c)}</span>
    </label>`).join("");
}

function afficherIngredients() {
  const conteneur = document.getElementById("ingredients-recette");
  if (ingredientsEnCours.length === 0) {
    conteneur.innerHTML = `<p class="legende">Aucun produit. Cherche-en un ci-dessous 👇</p>`;
    return;
  }
  conteneur.innerHTML = ingredientsEnCours.map((ingredient, index) => {
    const produit = produitsCatalogue.find((p) => p.id === ingredient.produitId);
    return `
      <div class="ligne-ingredient">
        <span class="nom-ingredient">${echapper(produit ? produit.nom : "Produit supprimé")}</span>
        <input type="number" class="qte-ingredient" data-index="${index}"
               value="${ingredient.quantite ?? ""}" min="0" step="any" inputmode="decimal" placeholder="Qté">
        <span class="unite-ingredient">${echapper(produit ? accorderUnite(ingredient.quantite, produit.unite) : "")}</span>
        <button type="button" class="btn-retirer" data-index="${index}" aria-label="Retirer">✕</button>
      </div>`;
  }).join("");
}

// Propose les produits qui correspondent au texte tapé, + "Créer" s'il n'existe pas
function afficherSuggestions() {
  const texte = rechercheIngredient.value.trim();
  if (!texte) {
    suggestions.innerHTML = "";
    return;
  }
  const dejaAjoutes = ingredientsEnCours.map((i) => i.produitId);
  const trouves = produitsCatalogue
    .filter((p) => !dejaAjoutes.includes(p.id) && normaliser(p.nom).includes(normaliser(texte)))
    .slice(0, 6); // 6 suggestions maximum
  const existeDeja = produitsCatalogue.some((p) => normaliser(p.nom) === normaliser(texte));

  let html = trouves.map((p) =>
    `<button type="button" class="suggestion" data-id="${p.id}">${echapper(p.nom)} <small>${echapper(p.unite)}</small></button>`
  ).join("");
  if (!existeDeja) {
    html += `<button type="button" class="suggestion creer">＋ Créer « ${echapper(texte)} »</button>`;
  }
  suggestions.innerHTML = html;
}

function ajouterIngredient(produitId) {
  ingredientsEnCours.push({ produitId, quantite: null });
  rechercheIngredient.value = "";
  suggestions.innerHTML = "";
  afficherIngredients();
  // Place directement le curseur dans la quantité du produit ajouté
  const quantites = document.querySelectorAll(".qte-ingredient");
  quantites[quantites.length - 1].focus();
}

async function ouvrirFormulaireRecette(recette) {
  recetteEnCours = recette;
  produitsCatalogue = await store.listerProduits();
  formRecette.reset();
  document.getElementById("titre-dialogue-recette").textContent =
    recette ? "Modifier la recette" : "Nouvelle recette";
  document.getElementById("btn-supprimer-recette").hidden = !recette;

  champsRecette.nom.value = recette?.nom ?? "";
  champsRecette.portions.value = recette?.portions ?? 3;
  champsRecette.notes.value = recette?.notes ?? "";
  // On travaille sur une COPIE : rien n'est modifié tant qu'on n'a pas enregistré
  ingredientsEnCours = recette ? recette.ingredients.map((i) => ({ ...i })) : [];

  afficherCasesCategories(recette?.categories ?? []);
  afficherIngredients();
  suggestions.innerHTML = "";
  ouvrirFenetre(dialogueRecette);
}

// ========== Événements ==========

document.getElementById("recherche-recette").addEventListener("input", afficherRecettes);
document.getElementById("btn-ajouter-recette").addEventListener("click", () => ouvrirFormulaireRecette(null));

document.getElementById("filtres-recettes").addEventListener("click", (evenement) => {
  const puce = evenement.target.closest(".puce");
  if (!puce) return;
  filtreCategorie = puce.dataset.categorie;
  afficherFiltres();
  afficherRecettes();
});

document.getElementById("liste-recettes").addEventListener("click", (evenement) => {
  if (evenement.target.closest("a")) return; // un clic sur le lien ouvre juste la recette en ligne
  const carte = evenement.target.closest(".carte-recette");
  if (carte) ouvrirFormulaireRecette(recettes.find((r) => r.id === carte.dataset.id));
});

rechercheIngredient.addEventListener("input", afficherSuggestions);

suggestions.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest(".suggestion");
  if (!bouton) return;
  if (bouton.classList.contains("creer")) {
    // Ouvre le formulaire Produit PAR-DESSUS la recette, pré-rempli avec le texte tapé
    ouvrirFormulaire(null, rechercheIngredient.value.trim(), async (nouveauProduit) => {
      produitsCatalogue = await store.listerProduits();
      ajouterIngredient(nouveauProduit.id);
    });
  } else {
    ajouterIngredient(bouton.dataset.id);
  }
});

const listeIngredients = document.getElementById("ingredients-recette");

// On enregistre la quantité à chaque frappe, sans réafficher la liste (le curseur ne saute pas)
listeIngredients.addEventListener("input", (evenement) => {
  const champ = evenement.target;
  if (!champ.classList.contains("qte-ingredient")) return;
  const ingredient = ingredientsEnCours[champ.dataset.index];
  ingredient.quantite = champ.value === "" ? null : Number(champ.value);
  // L'unité à côté passe au pluriel (ou au singulier) pendant la frappe
  const produit = produitsCatalogue.find((p) => p.id === ingredient.produitId);
  if (produit) {
    champ.parentElement.querySelector(".unite-ingredient").textContent =
      accorderUnite(ingredient.quantite, produit.unite);
  }
});

listeIngredients.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest(".btn-retirer");
  if (!bouton) return;
  ingredientsEnCours.splice(Number(bouton.dataset.index), 1);
  afficherIngredients();
});

// La touche Entrée ne doit pas valider la recette par erreur
formRecette.addEventListener("keydown", (evenement) => {
  if (evenement.key !== "Enter" || evenement.target.tagName === "TEXTAREA") return;
  evenement.preventDefault();
  // Dans la recherche, Entrée choisit la première suggestion
  if (evenement.target === rechercheIngredient) suggestions.querySelector(".suggestion")?.click();
});

formRecette.addEventListener("submit", async (evenement) => {
  evenement.preventDefault();
  const categories = [...formRecette.querySelectorAll('input[name="categorie"]:checked')]
    .map((caseCochee) => caseCochee.value);

  await store.enregistrerRecette({
    id: recetteEnCours?.id,
    nom: champsRecette.nom.value.trim(),
    portions: Number(champsRecette.portions.value),
    categories,
    notes: champsRecette.notes.value.trim(),
    ingredients: ingredientsEnCours,
  });
  dialogueRecette.close();
  await rechargerRecettes();
});

document.getElementById("btn-supprimer-recette").addEventListener("click", async () => {
  const { repas, restesAVenir } = await store.impactSuppressionRecette(recetteEnCours.id);
  const avertissements = [];
  if (repas > 0) {
    avertissements.push(`⚠️ Elle est ${repas} fois dans le planning : ces repas seront aussi effacés de l'historique.`);
  }
  if (restesAVenir > 0) avertissements.push("⚠️ Les restes prévus dans les prochains jours seront retirés.");
  const accord = await demander(`Supprimer « ${recetteEnCours.nom} » ?`, avertissements.join("\n\n"),
    { oui: "Supprimer", danger: true });
  if (!accord) return;
  try {
    await store.supprimerRecette(recetteEnCours.id);
  } catch (erreur) {
    await informer("Suppression impossible", erreur.message); // ex. recette prévue dans le planning
    return;
  }
  dialogueRecette.close();
  await rechargerRecettes();
});

// Lancement de la page
async function initialiserRecettes() {
  afficherFiltres();
  await rechargerRecettes();
}