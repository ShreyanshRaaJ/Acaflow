import fs from "fs";
import path from "path";
import type { BrandAssetAvailability } from "@/types/acaflow";

export function detectPomelliAssets(): BrandAssetAvailability {
  const brandDir = path.join(process.cwd(), "public", "brand");

  const check = (filename: string) => {
    try {
      const fullPath = path.join(brandDir, filename);
      if (!fs.existsSync(fullPath)) return false;
      const stats = fs.statSync(fullPath);
      return stats.isFile() && stats.size > 0;
    } catch {
      return false;
    }
  };

  return {
    hasHeroVisual: check("hero-visual.png"),
    hasOgBanner: check("og-banner.png"),
    hasBrandAccent: check("brand-accent.png"),
  };
}
