import React from "react";
import { detectPomelliAssets } from "@/lib/brand-assets";
import { LandingExperience } from "@/components/landing/LandingExperience";

export default function HomePage() {
  const assets = detectPomelliAssets();
  return <LandingExperience assets={assets} />;
}
