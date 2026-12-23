// Connexion à Supabase : page de connexion, déconnexion, et ouverture de l'appli une fois connecté

const URL_SUPABASE = "https://uemrgbushmatdinllddi.supabase.co";
// Clé PUBLIQUE, faite pour être visible : sans compte de la famille, elle n'ouvre rien.
// ⚠️ Ne jamais mettre ici la clé secrète (sb_secret_… ou service_role)
const CLE_PUBLIQUE = "sb_publishable__ImTPNaLb5AeP-08BtzWVQ_I0vWQzbK";

// L'endroit où Supabase garde la connexion sur le téléphone
const CLE_CONNEXION = "breezylist-connexion";

const clientSupabase = supabase.createClient(URL_SUPABASE, CLE_PUBLIQUE, {
  auth: { storageKey: CLE_CONNEXION, detectSessionInUrl: false },
  // Réseau très faible (fond du magasin) : on abandonne après 15 s au lieu d'attendre sans fin
  global: { fetch: (url, options) => fetch(url, { ...options, signal: options?.signal ?? AbortSignal.timeout(15000) }) },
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
  arreterSynchro(); // dans synchro.js
  document.querySelectorAll("dialog[open]").forEach((dialogue) => dialogue.close());
  document.body.classList.remove("connecte");
  document.body.classList.add("deconnecte");
}

function entrerDansAppli() {
  if (estConnecte()) return; // Supabase signale la connexion plusieurs fois
  document.body.classList.remove("deconnecte");
  document.body.classList.add("connecte");
  formConnexion.reset();
  montrerMotDePasse(false);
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
    // setTimeout : Supabase interdit de lui faire une demande pendant qu'il nous prévient
    if (evenement === "SIGNED_IN") setTimeout(entrerDansAppli);
    if (evenement === "SIGNED_OUT") setTimeout(afficherConnexion);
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
function montrerMotDePasse(visible) {
  champMotDePasse.type = visible ? "text" : "password";
  boutonVoir.classList.toggle("visible", visible); // œil ou œil barré (voir style.css)
  boutonVoir.setAttribute("aria-label", visible ? "Masquer le mot de passe" : "Voir le mot de passe");
}

boutonVoir.addEventListener("click", () => montrerMotDePasse(champMotDePasse.type === "password"));

// ========== Se déconnecter ==========

boutonDeconnexion.addEventListener("click", async () => {
  boutonDeconnexion.disabled = true;
  if (store.envois().length > 0) await synchroniser(); // dernière chance d'envoyer
  boutonDeconnexion.disabled = false;

  const perdus = store.envois().length > 0;
  const oui = await demander("Se déconnecter\u00a0?", perdus
    ? "⚠️ Des changements n'ont pas encore été envoyés, faute de réseau. Si tu te déconnectes maintenant, ils seront perdus."
    : "Il faudra ton e-mail et ton mot de passe pour revenir.",
    { oui: "Se déconnecter", danger: perdus });
  if (!oui) return;

  boutonDeconnexion.disabled = true;
  // "local" = seulement ce téléphone : les autres appareils restent connectés
  await clientSupabase.auth.signOut({ scope: "local" });
  boutonDeconnexion.disabled = false;
  // Sans réseau, Supabase renvoie une erreur mais oublie quand même la connexion :
  // on vérifie donc ce qui reste vraiment sur le téléphone
  if (localStorage.getItem(CLE_CONNEXION)) informer("Déconnexion impossible", "Réessaie dans un instant.");
  else {
    afficherConnexion();
    store.oublier();
  }
});
