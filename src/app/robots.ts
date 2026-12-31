import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/about", "/terms", "/privacy"],
        disallow: ["/api/", "/dashboard"],
      },
    ],
    sitemap: "https://duhook.vercel.app/sitemap.xml",
  };
}
