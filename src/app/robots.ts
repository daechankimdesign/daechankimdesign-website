import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Nothing is disallowed: a crawler has to open a page to read its noindex tag.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
