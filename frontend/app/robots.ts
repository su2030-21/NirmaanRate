import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/dashboard", "/inquiries", "/api/"],
    },
    sitemap: "https://nirmaanrate.vercel.app/sitemap.xml",
  };
}
