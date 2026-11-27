// Données chargées au TOUT PREMIER lancement de l'appli
function donneesInitiales() {
  // L'ordre de ce tableau = l'ordre du parcours en magasin
  const rayons = [
    { id: "divers", nom: "Divers", parent: null },
    { id: "hygiene", nom: "Hygiène", parent: null },
    { id: "boissons", nom: "Boissons", parent: null },
    { id: "bio", nom: "Bio", parent: null },
    { id: "sucre", nom: "Épicerie sucrée", parent: null },
    { id: "sucre-petitdej", nom: "Petit-déjeuner", parent: "sucre" },
    { id: "sucre-biscuits", nom: "Biscuits & gâteaux", parent: "sucre" },
    { id: "sucre-chocolat", nom: "Chocolat & confiserie", parent: "sucre" },
    { id: "sucre-patisserie", nom: "Aides à la pâtisserie", parent: "sucre" },
    { id: "sale", nom: "Épicerie salée", parent: null },
    { id: "sale-aperitif", nom: "Apéritif", parent: "sale" },
    { id: "sale-condiments", nom: "Condiments", parent: "sale" },
    { id: "sale-feculents", nom: "Féculents & céréales", parent: "sale" },
    { id: "sale-conserves", nom: "Conserves", parent: "sale" },
    { id: "sale-monde", nom: "Produits du monde", parent: "sale" },
    { id: "fruits-legumes", nom: "Fruits & légumes", parent: null },
    { id: "fromages", nom: "Fromages", parent: null },
    { id: "viande-rayon", nom: "Viande en rayon", parent: null },
    { id: "charcuterie", nom: "Charcuterie", parent: null },
    { id: "boucherie", nom: "Boucherie", parent: null },
    { id: "pain", nom: "Pain", parent: null },
    { id: "poissonnerie", nom: "Poissonnerie", parent: null },
    { id: "laitiers", nom: "Produits laitiers & œufs", parent: null },
    { id: "surgeles", nom: "Surgelés & plats préparés", parent: null },
  ];
  rayons.forEach((rayon, index) => (rayon.ordre = index));

  // Petit raccourci pour créer un produit sans tout réécrire
  const p = (nom, rayonId, unite, options = {}) => ({
    id: crypto.randomUUID(),
    nom, rayonId, unite,
    marque: "", toujoursEnStock: false, courant: false,
    ...options, // remplace les valeurs par défaut si besoin
  });
  const stock = { toujoursEnStock: true };
  const courant = { courant: true };

  const produits = [
    p("Liquide vaisselle", "divers", "pièce"),
    p("Sacs poubelle", "divers", "paquet"),
    p("Papier toilette", "hygiene", "paquet", courant),
    p("Dentifrice", "hygiene", "pièce"),
    p("Eau", "boissons", "L", courant),
    p("Café", "sucre-petitdej", "paquet", courant),
    p("Confiture", "sucre-petitdej", "pot"),
    p("Chocolat noir", "sucre-chocolat", "g"),
    p("Farine", "sucre-patisserie", "g"),
    p("Sucre", "sucre-patisserie", "g", stock),
    p("Levure chimique", "sucre-patisserie", "sachet"),
    p("Sel", "sale-condiments", "g", stock),
    p("Poivre", "sale-condiments", "g", stock),
    p("Huile d'olive", "sale-condiments", "cl", stock),
    p("Moutarde", "sale-condiments", "pot"),
    p("Pâtes", "sale-feculents", "g"),
    p("Riz", "sale-feculents", "g"),
    p("Semoule", "sale-feculents", "g"),
    p("Tomates concassées", "sale-conserves", "boîte"),
    p("Thon", "sale-conserves", "boîte"),
    p("Oignon", "fruits-legumes", "pièce"),
    p("Ail", "fruits-legumes", "pièce"),
    p("Pomme de terre", "fruits-legumes", "kg"),
    p("Carotte", "fruits-legumes", "g"),
    p("Tomate", "fruits-legumes", "pièce"),
    p("Courgette", "fruits-legumes", "pièce"),
    p("Citron", "fruits-legumes", "pièce"),
    p("Salade", "fruits-legumes", "pièce"),
    p("Pomme", "fruits-legumes", "pièce"),
    p("Banane", "fruits-legumes", "pièce"),
    p("Emmental râpé", "fromages", "g"),
    p("Parmesan", "fromages", "g"),
    p("Filet de poulet", "viande-rayon", "g"),
    p("Steak haché", "viande-rayon", "pièce"),
    p("Jambon blanc", "charcuterie", "tranche"),
    p("Lardons", "charcuterie", "g"),
    p("Rôti de porc", "boucherie", "g"),
    p("Baguette", "pain", "pièce", courant),
    p("Pavé de saumon", "poissonnerie", "pièce"),
    p("Œufs", "laitiers", "pièce"),
    p("Lait", "laitiers", "L", courant),
    p("Beurre", "laitiers", "g"),
    p("Crème fraîche", "laitiers", "cl"),
    p("Yaourt nature", "laitiers", "pièce", courant),
    p("Petits pois", "surgeles", "g"),
  ];

  return { rayons, produits, recettes: [], planning: [], liste: [] };
}