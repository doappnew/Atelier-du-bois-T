// Modèles de devis de menuiserie : lignes à compléter (quantité et prix) selon l'ouvrage.
export interface Modele {
  nom: string;
  mots: string[]; // mots qui déclenchent la suggestion automatique
  lignes: { designation: string; detail?: string; quantity: number }[];
}

const L = (designation: string, detail?: string, quantity = 1) => ({ designation, detail, quantity });
const FINITION = L("Finition", "Ponçage, teinte, vernis ou peinture");
const MO = L("Main d'œuvre de fabrication");
const LIVRAISON = L("Livraison et installation");

export const MODELES: Modele[] = [
  {
    nom: "Lit",
    mots: ["lit"],
    lignes: [
      L("Structure du lit en bois massif", "Cadre, tête de lit, pied de lit"),
      L("Sommier à lattes"),
      L("Tête de lit : décor, sculpture ou rangements"),
      L("Quincaillerie et assemblages", "Vis, équerres, fixations"),
      FINITION,
      MO,
      L("Livraison et montage sur place"),
    ],
  },
  {
    nom: "Armoire / dressing",
    mots: ["armoire", "dressing", "garde"],
    lignes: [
      L("Caisson et structure"),
      L("Portes et façades"),
      L("Aménagement intérieur", "Étagères, penderie, tiroirs"),
      L("Quincaillerie", "Charnières, poignées, glissières, serrure"),
      FINITION,
      MO,
      L("Livraison et pose"),
    ],
  },
  {
    nom: "Table à manger / table",
    mots: ["table", "manger"],
    lignes: [L("Plateau en bois massif"), L("Piétement"), FINITION, MO, LIVRAISON],
  },
  {
    nom: "Chaises",
    mots: ["chaise", "fauteuil", "canapé", "salon"],
    lignes: [
      L("Structure en bois (par pièce)", undefined, 1),
      L("Assise et dossier", "Rembourrage, tissu ou cannage"),
      FINITION,
      MO,
      LIVRAISON,
    ],
  },
  {
    nom: "Bureau",
    mots: ["bureau"],
    lignes: [L("Plateau et structure"), L("Tiroirs et rangements"), L("Quincaillerie", "Glissières, poignées, serrure"), FINITION, MO, LIVRAISON],
  },
  {
    nom: "Cuisine / meuble de rangement",
    mots: ["cuisine", "meuble", "buffet", "bibliothèque", "rangement", "tv", "chevet", "mural"],
    lignes: [
      L("Caissons et structure"),
      L("Façades et portes"),
      L("Plan de travail ou plateau"),
      L("Quincaillerie", "Charnières, glissières, poignées"),
      FINITION,
      MO,
      L("Livraison et pose"),
    ],
  },
  {
    nom: "Porte",
    mots: ["porte"],
    lignes: [
      L("Vantail en bois massif"),
      L("Cadre (dormant) et chambranles"),
      L("Quincaillerie", "Paumelles, serrure, poignée"),
      FINITION,
      MO,
      L("Pose sur place"),
    ],
  },
  {
    nom: "Autre ouvrage (modèle général)",
    mots: [],
    lignes: [L("Matériaux : bois"), L("Quincaillerie et fournitures"), FINITION, MO, L("Livraison et pose")],
  },
];

export function modeleSuggere(texte: string): Modele {
  const t = texte.toLowerCase();
  return MODELES.find((m) => m.mots.some((w) => t.includes(w))) ?? MODELES[MODELES.length - 1];
}
