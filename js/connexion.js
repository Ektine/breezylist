// Connexion à Supabase : page de connexion, déconnexion, et ouverture de l'appli une fois connecté

const URL_SUPABASE = "https://uemrgbushmatdinllddi.supabase.co";
// Clé PUBLIQUE, faite pour être visible : sans compte de la famille, elle n'ouvre rien.
// ⚠️ Ne jamais mettre ici la clé secrète (sb_secret_… ou service_role)
const CLE_PUBLIQUE = "sb_publishable__ImTPNaLb5AeP-08BtzWVQ_I0vWQzbK";

// L'endroit où Supabase garde la connexion sur le téléphone
const CLE_CONNEXION = "breezylist-connexion";

const clientSupabase = supabase.createClient(URL_SUPABASE, CLE_PUBLIQUE, {
  auth: { storageKey: CLE_CONNEXION, detectSessionInUrl: false },
});

const formConnexion = document.getElementById("form-connexion");
const champMotDePasse = formConnexion.elements.motDePasse;
const boutonConnexion = document.getElementById("btn-connexion");
const boutonVoir = document.getElementById("btn-voir-mot-de-passe");
const erreurConnexion = document.getElementById("erreur-connexion");
const boutonDeconnexion = document.getElementById("btn-deconnexion");

function estConnecte() {
  return document.body.classList.contains("connecte");
}

// ========== Passer de la page de connexion à l'appli, et inversement ==========

function afficherConnexion() {
  document.querySelectorAll("dialog[open]").forEach((dialogue) => dialogue.close());
  document.body.classList.remove("connecte");
  document.body.classList.add("deconnecte");
}

function entrerDansAppli() {
  if (estConnecte()) return; // Supabase signale la connexion plusieurs fois
  document.body.classList.remove("deconnecte");
  document.body.classList.add("connecte");
  formConnexion.reset();
  masquerMotDePasse();
  erreurConnexion.textContent = "";
  ouvrirAppli(); // dans app.js
}

// Appelé au démarrage. On regarde seulement si une connexion est gardée sur le téléphone,
// sans interroger Supabase : l'appli s'ouvre donc tout de suite, même sans réseau au magasin.
// Si cette connexion n'est plus valable, Supabase le signale juste après (SIGNED_OUT)
function demarrerConnexion() {
  if (localStorage.getItem(CLE_CONNEXION)) entrerDansAppli();
  else afficherConnexion();

  clientSupabase.auth.onAuthStateChange((evenement) => {
    if (evenement === "SIGNED_IN") entrerDansAppli();
    if (evenement === "SIGNED_OUT") afficherConnexion();
  });
}

// ========== Se connecter ==========

// Traduit les erreurs de Supabase
function messageErreur(erreur) {
  if (erreur.code === "invalid_credentials") return "E-mail ou mot de passe incorrect.";
  if (erreur.status === 429) return "Trop d'essais. Attends quelques minutes, puis réessaie.";
  if (erreur.name === "AuthRetryableFetchError") return "Connexion impossible. Vérifie ton réseau, puis réessaie.";
  return "La connexion n'a pas marché. Réessaie dans un instant.";
}

formConnexion.addEventListener("submit", async (evenement) => {
  evenement.preventDefault();
  erreurConnexion.textContent = "";
  boutonConnexion.disabled = true;
  boutonConnexion.textContent = "Connexion…";

  const { error: erreur } = await clientSupabase.auth.signInWithPassword({
    email: formConnexion.elements.email.value.trim(),
    password: champMotDePasse.value,
  });

  boutonConnexion.disabled = false;
  boutonConnexion.textContent = "Se connecter";
  if (erreur) erreurConnexion.textContent = messageErreur(erreur);
  else entrerDansAppli();
});

// Voir le mot de passe : évite les fautes de frappe sur téléphone
boutonVoir.addEventListener("click", () => {
  const visible = champMotDePasse.type === "password";
  champMotDePasse.type = visible ? "text" : "password";
  boutonVoir.textContent = visible ? "Masquer" : "Voir";
});

function masquerMotDePasse() {
  champMotDePasse.type = "password";
  boutonVoir.textContent = "Voir";
}

// ========== Se déconnecter ==========

boutonDeconnexion.addEventListener("click", async () => {
  const oui = await demander("Se déconnecter\u00a0?",
    "Il faudra ton e-mail et ton mot de passe pour revenir.",
    { oui: "Se déconnecter" });
  if (!oui) return;

  boutonDeconnexion.disabled = true;
  // "local" = seulement ce téléphone : les autres appareils restent connectés
  await clientSupabase.auth.signOut({ scope: "local" });
  boutonDeconnexion.disabled = false;
  // Sans réseau, Supabase renvoie une erreur mais oublie quand même la connexion :
  // on vérifie donc ce qui reste vraiment sur le téléphone
  if (localStorage.getItem(CLE_CONNEXION)) informer("Déconnexion impossible", "Réessaie dans un instant.");
  else afficherConnexion();
});
