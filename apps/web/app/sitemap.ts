import type { MetadataRoute } from "next";
import { SAJT } from "@/lib/kontakt";

export const dynamic = "force-static";

/** The pages a search engine should know of. The account page is left out: it has nothing to read. */
const SIDOR = [
  "/",
  "/plan/",
  "/uppfoljning/",
  "/nar-kan-jag-sluta-jobba/",
  "/lonevaxling-eller-isk/",
  "/ga-ner-i-arbetstid/",
  "/isk-skatt/",
  "/skatt-pa-lon-och-pension/",
  "/kallor/",
  "/ordlista/",
  "/om/",
  "/integritet/",
  "/villkor/",
  "/kontakt/",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return SIDOR.map((sida) => ({ url: `${SAJT}${sida}` }));
}
