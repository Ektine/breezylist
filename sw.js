// Service worker : garde une copie de l'appli sur le téléphone pour qu'elle marche sans réseau.
// Il ne touche JAMAIS aux données (recettes, planning…), seulement aux fichiers de l'appli.

// ⚠️ À augmenter à chaque mise en ligne (v2, v3…) : c'est ce qui déclenche
// la mise à jour sur les téléphones. Sinon ils gardent l'ancienne version.
const VERSION = "v4";

const PREFIXE = "breezylist-fichiers-";
const NOM_CACHE = PREFIXE + VERSION;

// Tout nouveau fichier de l'appli doit être ajouté ici
const FICHIERS = [
  "./",
  "manifest.webmanifest",
  "css/style.css",
  "lib/supabase.js",
  "js/outils.js",
  "js/fenetres.js",
  "js/connexion.js",
  "js/donnees-initiales.js",
  "js/store.js",
  "js/produits.js",
  "js/recettes.js",
  "js/planning.js",
  "js/liste.js",
  "js/app.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-512-maskable.png",
];

// Avec Live Server, on préfère les fichiers du disque pour voir ses modifications tout de suite
const EN_LOCAL = ["localhost", "127.0.0.1"].includes(self.location.hostname);

// 1. Nouvelle version : on télécharge tous les fichiers d'un coup.
// S'il en manque un seul, rien n'est installé et l'ancienne version continue de marcher
self.addEventListener("install", (evenement) => {
  evenement.waitUntil((async () => {
    const cache = await caches.open(NOM_CACHE);
    // "reload" = depuis le serveur, sans passer par la mémoire du navigateur
    await cache.addAll(FICHIERS.map((fichier) => new Request(fichier, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

// 2. On supprime les fichiers des anciennes versions
self.addEventListener("activate", (evenement) => {
  evenement.waitUntil((async () => {
    const noms = await caches.keys();
    const anciens = noms.filter((nom) => nom.startsWith(PREFIXE) && nom !== NOM_CACHE);
    await Promise.all(anciens.map((nom) => caches.delete(nom)));
  })());
});

// 3. À chaque fichier demandé : la copie du téléphone d'abord, le réseau sinon
self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  // Le reste (autres sites, envois de données) passe normalement par le réseau
  if (requete.method !== "GET" || !requete.url.startsWith(self.registration.scope)) return;
  evenement.respondWith(EN_LOCAL ? reseauDAbord(requete) : copieDAbord(requete));
});

async function chercherCopie(requete) {
  const cache = await caches.open(NOM_CACHE);
  // Il n'y a qu'une page HTML : toute ouverture de l'appli mène à elle
  return cache.match(requete.mode === "navigate" ? "./" : requete);
}

async function copieDAbord(requete) {
  return (await chercherCopie(requete)) ?? fetch(requete);
}

async function reseauDAbord(requete) {
  try {
    return await fetch(requete);
  } catch {
    return (await chercherCopie(requete)) ?? Response.error();
  }
}
