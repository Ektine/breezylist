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