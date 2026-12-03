export type CardOrientation = "portrait" | "landscape";

export type CardSet = {
  id: string;
  name: string;
};

export type Card = {
  id: string;
  name: string;
  subtitle: string | null;
  set: CardSet;
  collectorNumber: number;
  cardCode: string;
  type: string;
  domains: string[];
  energy: string | null;
  might: string | null;
  power: string | null;
  rarity: string;
  rulesText: string;
  artist: string;
  image: string;
  orientation: CardOrientation;
  hash: string | null;
};

export type CatalogSet = {
  id: string;
  name: string;
  collectorNumberMax: number | null;
};

export type CatalogFile = {
  source: {
    galleryPage: string;
    dataUrl: string;
    buildId: string;
    fetchedAt: string;
  };
  hash: {
    algorithm: string;
    bits: number;
    imageWidth: number;
  };
  sets: CatalogSet[];
  cards: Card[];
};

export type CollectionEntry = {
  id: string;
  count: number;
  storageNote: string;
};
