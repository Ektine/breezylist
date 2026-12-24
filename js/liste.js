// Page Liste : calculée en direct à partir du planning de la semaine affichée.
// Elle réutilise "debutSemaine", "entrees" et "recettesPlanning" de planning.js.

let lignesListe = [];   // ce qui est enregistré : cases cochées, marques, ajouts manuels
let produitsListe = [];
let rayonsListe = [];
let articles = [];      // ce qu'on affiche : calcul + ajouts manuels
let aVerifier = [];     // produits 🏠 utilisés par les recettes de la semaine
let articleEnCours = null;
let idsChariot = [];    // produits dans le chariot au dernier affichage

const dialogueArticle = document.getElementById("dialogue-article");
const rechercheListe = document.getElementById("recherche-liste");
const suggestionsListe = document.getElementById("suggestions-liste");

// ========== Le calcul ==========
// Pour chaque plat cuisiné : quantité × (personnes + personnes des restes) ÷ portions
function calculerBesoins() {
  const finSemaine = ajouterJours(debutSemaine, 6);
  // sansQuantite = nombre de plats qui utilisent le produit sans préciser de quantité
  const besoins = new Map(); // produitId → { quantite, sansQuantite, recettes }
  const plats = entrees.filter((e) => !e.restesDe && e.date >= debutSemaine && e.date <= finSemaine);

  for (const plat of plats) {
    const recette = recettesPlanning.find((r) => r.id === plat.recetteId);
    if (!recette) continue;
    const personnesRestes = entrees
      .filter((e) => e.restesDe === plat.id)
      .reduce((total, e) => total + e.personnes, 0);
    const facteur = (plat.personnes + personnesRestes) / recette.portions;

    for (const ingredient of recette.ingredients) {
      if (!besoins.has(ingredient.produitId)) {
        besoins.set(ingredient.produitId, { quantite: 0, sansQuantite: 0, recettes: new Set() });
      }
      const besoin = besoins.get(ingredient.produitId);
      if (ingredient.quantite == null) besoin.sansQuantite++;
      else besoin.quantite += ingredient.quantite * facteur;
      besoin.recettes.add(recette.nom);
    }
  }
  return besoins;
}

// L'ordinateur calcule parfois 12,000000001 au lieu de 12 : on nettoie ces poussières
// AVANT d'arrondir au-dessus, sinon on achèterait une unité de trop
function arrondirQuantite(quantite, unite) {
  const propre = Math.round(quantite * 1000) / 1000;
  return UNITES_ENTIERES.includes(unite) ? Math.ceil(propre) : propre;
}

// Fusionne le calcul et les lignes enregistrées
function construireArticles(besoins) {
  articles = [];
  aVerifier = [];
  const idsAjoutesMain = lignesListe.filter((l) => l.manuel).map((l) => l.produitId);
  const tousLesIds = new Set([...besoins.keys(), ...idsAjoutesMain]);

  for (const produitId of tousLesIds) {
    const produit = produitsListe.find((p) => p.id === produitId);
    if (!produit) continue;
    const besoin = besoins.get(produitId);
    const ligne = lignesListe.find((l) => l.produitId === produitId);

    // 🏠 Toujours en stock et pas ajouté à la main → section "À vérifier"
    if (produit.achat === "placard" && !ligne?.manuel) {
      aVerifier.push({ produit, recettes: [...besoin.recettes] });
      continue;
    }

    const total = arrondirQuantite((besoin?.quantite ?? 0) + (ligne?.quantiteManuelle ?? 0), produit.unite);
    const sansQuantite = besoin?.sansQuantite ?? 0;

    // Le besoin a-t-il augmenté depuis que l'article a été coché ?
    const dejaAchete = ligne?.quantiteAchetee ?? 0;
    const manque = arrondirQuantite(Math.max(0, total - dejaAchete), produit.unite);
    const besoinAugmente = ligne?.quantiteAchetee != null &&
      (manque > 0 || sansQuantite > ligne.sansQuantiteAchetes);
    const coche = Boolean(ligne?.coche) && !besoinAugmente;

    articles.push({
      produit,
      ligne,
      total,
      sansQuantite,
      dejaAchete,
      quantite: coche ? total : manque, // à acheter : seulement ce qui manque
      recettes: besoin ? [...besoin.recettes] : [],
      marque: ligne?.marque ?? produit.marque, // la marque habituelle sert de suggestion
      coche,
    });
  }
}

async function rechargerListe() {
  entrees = await store.listerPlanning();
  recettesPlanning = await store.listerRecettes();
  produitsListe = await store.listerProduits();
  rayonsListe = await store.listerRayons();
  lignesListe = await store.listerListe(debutSemaine);
  construireArticles(calculerBesoins());
  afficherListe();
}

// ========== Affichage ==========

function texteQuantite(quantite, unite) {
  if (quantite <= 0) return "";
  const nombre = quantite.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
  return `${nombre} ${accorderUnite(quantite, unite)}`;
}

function ligneArticle(article) {
  const { unite } = article.produit;
  const dejaPris = !article.coche && article.dejaAchete > 0
    ? `Déjà pris : ${texteQuantite(article.dejaAchete, unite)}` : "";
  const details = [dejaPris, article.marque, article.recettes.join(", ")].filter(Boolean).map(echapper).join(" · ");
  return `
    <div class="article ${article.coche ? "coche" : ""}" data-id="${article.produit.id}">
      <button class="zone-coche" data-action="cocher">
        <span class="case-ronde">${article.coche ? "✓" : ""}</span>
        <span class="texte-article">
          <strong>${echapper(article.produit.nom)}</strong>
          ${details ? `<small>${details}</small>` : ""}
        </span>
        <span class="quantite">${echapper(texteQuantite(article.quantite, unite))}</span>
      </button>
      <button class="btn-editer" data-action="editer" aria-label="Modifier">✏️</button>
    </div>`;
}

function afficherAjoutsRapides() {
  // Un favori « à vérifier » a déjà son bouton « ＋ À acheter » : on ne le montre pas deux fois
  const dejaVisibles = [...articles, ...aVerifier].map((a) => a.produit.id);
  const favoris = produitsListe.filter((p) => p.favori && !dejaVisibles.includes(p.id));
  document.getElementById("ajouts-rapides").innerHTML = favoris
    .map((p) => `<button class="puce" data-produit="${p.id}">＋ ${echapper(p.nom)}</button>`)
    .join("");
}

function afficherListe() {
  const finSemaine = ajouterJours(debutSemaine, 6);
  document.getElementById("titre-semaine-liste").textContent =
    `Semaine du ${formatCourt(debutSemaine)} au ${formatCourt(finSemaine)} (à changer dans le Planning)`;
  afficherAjoutsRapides();

  // 1. À acheter, groupé par rayon dans l'ordre du magasin
  const aAcheter = articles.filter((a) => !a.coche);
  let html = "";
  for (const rayon of rayonsListe.filter((r) => !r.parent)) {
    // Le rayon + ses sous-rayons, dans l'ordre
    const idsRayon = [rayon.id, ...rayonsListe.filter((r) => r.parent === rayon.id).map((r) => r.id)];
    const duRayon = aAcheter
      .filter((a) => idsRayon.includes(a.produit.rayonId))
      .sort((x, y) => idsRayon.indexOf(x.produit.rayonId) - idsRayon.indexOf(y.produit.rayonId)
                      || x.produit.nom.localeCompare(y.produit.nom, "fr"));
    if (duRayon.length > 0) {
      html += `<h3 class="rayon">${echapper(rayon.nom)}</h3>${duRayon.map(ligneArticle).join("")}`;
    }
  }
  if (!html) {
    html = articles.length > 0
      ? `<p class="vide">🎉 Tout est dans le chariot !</p>`
      : `<p class="vide">La liste est vide.<br>Planifie des repas ou ajoute un produit.</p>`;
  }
  document.getElementById("articles-liste").innerHTML = html;

  // 2. Le chariot (articles cochés)
  const dansLeChariot = articles.filter((a) => a.coche);
  const chariot = document.getElementById("chariot");
  chariot.hidden = dansLeChariot.length === 0;
  // Un article vient d'y entrer (coché ici ou sur un autre téléphone) : le chariot se replie.
  // En décocher un ne le replie pas, pour pouvoir en décocher plusieurs à la suite
  const nouvelArticle = dansLeChariot.some((a) => !idsChariot.includes(a.produit.id));
  if (nouvelArticle || chariot.hidden) chariot.open = false;
  idsChariot = dansLeChariot.map((a) => a.produit.id);
  document.getElementById("titre-chariot").textContent = `🧺 Dans le chariot (${dansLeChariot.length})`;
  document.getElementById("articles-chariot").innerHTML = dansLeChariot.map(ligneArticle).join("");

  // 3. À vérifier à la maison
  document.getElementById("placard").hidden = aVerifier.length === 0;
  document.getElementById("titre-placard").textContent = `🏠 À vérifier à la maison (${aVerifier.length})`;
  document.getElementById("articles-placard").innerHTML = aVerifier.map((v) => `
    <div class="article">
      <span class="texte-article">
        <strong>${echapper(v.produit.nom)}</strong>
        <small>Pour : ${echapper(v.recettes.join(", "))}</small>
      </span>
      <button class="btn-secondaire btn-petit" data-produit="${v.produit.id}">＋ À acheter</button>
    </div>`).join("");

  document.getElementById("btn-courses-terminees").hidden = articles.length === 0;
}

// ========== Actions ==========

// Crée une ligne si elle n'existe pas encore pour ce produit
function ligneOuNouvelle(article) {
  return article.ligne ?? { semaine: debutSemaine, produitId: article.produit.id, manuel: false, quantiteManuelle: null };
}

async function ajouterManuel(produitId) {
  const ligne = lignesListe.find((l) => l.produitId === produitId);
  await store.enregistrerLigne({
    ...(ligne ?? { semaine: debutSemaine, produitId, quantiteManuelle: null }),
    manuel: true,
    coche: false, // déjà dans le chariot ? on le remet à acheter
  });
  await rechargerListe();
}

// Coche un article en retenant ce qui a été acheté (pour calculer un manque plus tard)
function cocherArticle(article) {
  return store.enregistrerLigne({
    ...ligneOuNouvelle(article),
    coche: true,
    quantiteAchetee: Math.max(article.total, article.dejaAchete),
    sansQuantiteAchetes: article.sansQuantite,
  });
}

// Décocher = « finalement je ne l'ai pas » : on oublie ce qui avait été acheté
function decocherArticle(article) {
  return store.enregistrerLigne({
    ...ligneOuNouvelle(article),
    coche: false,
    quantiteAchetee: null,
    sansQuantiteAchetes: 0,
  });
}

async function basculerCoche(produitId, ligneHtml = null) {
  const article = articles.find((a) => a.produit.id === produitId);
  if (article.coche) {
    await decocherArticle(article);
  } else {
    await cocherArticle(article); // on enregistre d'abord : l'animation n'est que visuelle
    if (ligneHtml) await animerVersChariot(ligneHtml);
  }
  await rechargerListe();
}

// La case se remplit de vert, puis la ligne glisse et se replie
async function animerVersChariot(ligneHtml) {
  ligneHtml.querySelector(".case-ronde").textContent = "✓";
  ligneHtml.style.setProperty("--hauteur", `${ligneHtml.offsetHeight}px`);
  ligneHtml.classList.add("part-chariot");
  // allSettled : on continue aussi si l'animation est interrompue (ou désactivée)
  const fin = Promise.allSettled(ligneHtml.getAnimations({ subtree: true }).map((a) => a.finished));
  // Sécurité : après 0,8 s on continue quoi qu'il arrive, la liste doit toujours se mettre à jour
  await Promise.race([fin, new Promise((continuer) => setTimeout(continuer, 800))]);
}

function ouvrirArticle(article) {
  articleEnCours = article;
  document.getElementById("titre-article").textContent = article.produit.nom;
  document.getElementById("info-article").textContent =
    article.recettes.length > 0 ? `Pour : ${article.recettes.join(", ")}` : "Ajouté à la main";
  document.getElementById("marque-article").value = article.marque ?? "";
  document.getElementById("quantite-article").value = article.ligne?.quantiteManuelle ?? "";
  document.getElementById("unite-article").textContent = `(${article.produit.unite})`;
  // On ne retire pas un produit venant d'une recette : il faut retirer le plat du planning.
  // Exception 🏠 : il a été ajouté à la main, le retirer le renvoie dans « À vérifier »
  document.getElementById("btn-retirer-article").hidden =
    article.recettes.length > 0 && article.produit.achat !== "placard";
  ouvrirFenetre(dialogueArticle);
}

function afficherSuggestionsListe() {
  const texte = rechercheListe.value.trim();
  if (!texte) {
    suggestionsListe.innerHTML = "";
    return;
  }
  const trouves = produitsListe.filter((p) => normaliser(p.nom).includes(normaliser(texte))).slice(0, 6);
  const existeDeja = produitsListe.some((p) => normaliser(p.nom) === normaliser(texte));
  suggestionsListe.innerHTML =
    trouves.map((p) => `<button type="button" class="suggestion" data-id="${p.id}">${echapper(p.nom)} <small>${echapper(p.unite)}</small></button>`).join("") +
    (existeDeja ? "" : `<button type="button" class="suggestion creer">＋ Créer « ${echapper(texte)} »</button>`);
}

// ========== Événements ==========

rechercheListe.addEventListener("input", afficherSuggestionsListe);
rechercheListe.addEventListener("keydown", (evenement) => {
  if (evenement.key !== "Enter") return;
  evenement.preventDefault();
  suggestionsListe.querySelector(".suggestion")?.click();
});

suggestionsListe.addEventListener("click", (evenement) => {
  const bouton = evenement.target.closest(".suggestion");
  if (!bouton) return;
  const texte = rechercheListe.value.trim();
  rechercheListe.value = "";
  suggestionsListe.innerHTML = "";
  if (bouton.classList.contains("creer")) {
    ouvrirFormulaire(null, texte, (nouveauProduit) => ajouterManuel(nouveauProduit.id));
  } else {
    ajouterManuel(bouton.dataset.id);
  }
});

// Pastilles ⭐ et boutons "＋ À acheter" de « À vérifier »
for (const id of ["ajouts-rapides", "articles-placard"]) {
  document.getElementById(id).addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-produit]");
    if (bouton) ajouterManuel(bouton.dataset.produit);
  });
}

// Cocher / modifier un article (dans la liste ou dans le chariot)
for (const id of ["articles-liste", "articles-chariot"]) {
  document.getElementById(id).addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest("[data-action]");
    if (!bouton) return;
    const ligneHtml = bouton.closest(".article");
    // Déjà en train de partir vers le chariot : on ignore un 2e toucher
    if (ligneHtml.classList.contains("part-chariot")) return;
    const produitId = ligneHtml.dataset.id;
    if (bouton.dataset.action === "cocher") basculerCoche(produitId, ligneHtml);
    else ouvrirArticle(articles.find((a) => a.produit.id === produitId));
  });
}

document.getElementById("btn-enregistrer-article").addEventListener("click", async () => {
  const valeur = document.getElementById("quantite-article").value;
  const quantiteManuelle = valeur === "" ? null : Number(valeur);
  await store.enregistrerLigne({
    ...ligneOuNouvelle(articleEnCours),
    coche: articleEnCours.coche,
    marque: document.getElementById("marque-article").value.trim(),
    quantiteManuelle,
    manuel: (articleEnCours.ligne?.manuel ?? false) || quantiteManuelle > 0,
  });
  dialogueArticle.close();
  await rechargerListe();
});

document.getElementById("btn-retirer-article").addEventListener("click", async () => {
  if (articleEnCours.ligne) await store.supprimerLigne(articleEnCours.ligne.id);
  dialogueArticle.close();
  await rechargerListe();
});

document.getElementById("btn-courses-terminees").addEventListener("click", async () => {
  const accord = await demander("Courses terminées ?",
    "Tous les articles restants seront marqués comme achetés et rangés dans « Dans le chariot ».\n\n" +
    "Si vous ajoutez ensuite un plat au planning, ses produits apparaîtront normalement dans la liste.",
    { oui: "Tout cocher" });
  if (!accord) return;
  for (const article of articles.filter((a) => !a.coche)) {
    await cocherArticle(article);
  }
  await rechargerListe();
});