import type { MetadataRoute } from "next";

const BASE_URL = "https://nirmaanrate.vercel.app";
const MATERIAL_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: BASE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${BASE_URL}/materials`, changeFrequency: "hourly", priority: 0.9 },
    ...MATERIAL_IDS.map((id) => ({
      url: `${BASE_URL}/compare/${id}`,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];
}
