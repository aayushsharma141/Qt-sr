import { getDb, getPublicCatalogue } from "./database";

const db = getDb();
const catalogue = getPublicCatalogue(db);
console.log(
  `Database seeded & verified: ${catalogue.categories.length} categories, ${catalogue.services.length} services, ${catalogue.packages.length} curated packages.`
);
