import type { MetadataRoute } from "next";
import { SAJT } from "@/lib/kontakt";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${SAJT}/sitemap.xml` };
}
