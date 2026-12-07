import { getPublicCatalogue } from "@/db/database";
import { StorefrontBuilder } from "@/components/StorefrontBuilder";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const catalogue = getPublicCatalogue();
  return <StorefrontBuilder initialCatalogue={catalogue} />;
}
