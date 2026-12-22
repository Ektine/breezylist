// Comportement commun à toutes les fenêtres (<dialog>) : ouvrir, fermer, poser une question
//
// Dans index.html :
// - data-fermer sur un bouton (✕, Annuler) : il ferme sa fenêtre
// - data-sans-confirmation sur une fenêtre : elle n'a rien à perdre, on ferme sans demander

// Résume tout ce qui est saisi dans une fenêtre, pour savoir si quelque chose a changé.
// Les champs de recherche ne comptent pas : ils ne sont pas enregistrés
function etatFenetre(dialogue) {
  const elements = dialogue.querySelectorAll("input:not([type=search]), textarea, .nom-ingredient");
  return JSON.stringify([...elements].map((e) => {
    if (e.type === "checkbox" || e.type === "radio") return e.checked;
    return e.value ?? e.textContent;
  }));
}

function ouvrirFenetre(dialogue) {
  dialogue.dataset.etatInitial = etatFenetre(dialogue);
  dialogue.showModal();
  dialogue.scrollTop = 0;
}

function aDesModifications(dialogue) {
  if ("sansConfirmation" in dialogue.dataset) return false;
  return etatFenetre(dialogue) !== dialogue.dataset.etatInitial;
}

// Ferme sans enregistrer, mais demande d'abord si une saisie serait perdue
async function quitterFenetre(dialogue) {
  if (aDesModifications(dialogue)) {
    const abandonner = await demander("Abandonner les modifications\u00a0?",
      "Ce que tu viens de changer ne sera pas enregistré.",
      { oui: "Abandonner", non: "Continuer", danger: true });
    if (!abandonner) return;
  }
  dialogue.close();
}

// Vrai si on a touché l'écran en dehors de la fenêtre
function estDehors(dialogue, evenement) {
  if (evenement.target !== dialogue) return false; // on a touché un élément de la fenêtre
  const cadre = dialogue.getBoundingClientRect();
  return evenement.clientX < cadre.left || evenement.clientX > cadre.right ||
         evenement.clientY < cadre.top || evenement.clientY > cadre.bottom;
}

for (const dialogue of document.querySelectorAll("dialog")) {
  // ✕ et Annuler
  dialogue.querySelectorAll("[data-fermer]").forEach((bouton) =>
    bouton.addEventListener("click", () => quitterFenetre(dialogue)));

  // Toucher à côté. Le doigt doit s'être posé ET levé dehors,
  // sinon sélectionner du texte en débordant fermerait la fenêtre
  let poseDehors = false;
  dialogue.addEventListener("pointerdown", (e) => (poseDehors = estDehors(dialogue, e)));
  dialogue.addEventListener("click", (e) => {
    if (poseDehors && estDehors(dialogue, e)) quitterFenetre(dialogue);
  });

  // Bouton retour d'Android (ou touche Échap)
  dialogue.addEventListener("cancel", (e) => {
    if (!aDesModifications(dialogue)) return; // rien à perdre : la fenêtre se ferme toute seule
    e.preventDefault();
    quitterFenetre(dialogue);
  });
}

// ========== Questions et messages (à la place de confirm et alert) ==========

const dialogueMessage = document.getElementById("dialogue-message");
const boutonOui = document.getElementById("btn-message-oui");
const boutonNon = document.getElementById("btn-message-non");
let repondre = null; // la fonction qui transmet la réponse à la question en cours

// Pose une question. Exemple : if (!(await demander("Supprimer ?"))) return;
// Fermer sans répondre équivaut à « non »
function demander(titre, texte = "", { oui = "OK", non = "Annuler", danger = false } = {}) {
  document.getElementById("titre-message").textContent = titre;
  document.getElementById("texte-message").textContent = texte;
  boutonOui.textContent = oui;
  boutonOui.classList.toggle("danger", danger);
  boutonNon.textContent = non ?? "";
  boutonNon.hidden = !non;
  ouvrirFenetre(dialogueMessage);
  return new Promise((resoudre) => (repondre = resoudre));
}

// Affiche une simple information, avec un seul bouton
function informer(titre, texte = "") {
  return demander(titre, texte, { oui: "J'ai compris", non: null });
}

boutonOui.addEventListener("click", () => {
  dialogueMessage.close();
  repondre?.(true);
  repondre = null;
});

// Fermée autrement (✕, Annuler, à côté, bouton retour) : c'est « non »
dialogueMessage.addEventListener("close", () => {
  if (dialogueMessage.open) return; // une nouvelle question vient déjà de s'ouvrir
  repondre?.(false);
  repondre = null;
});
