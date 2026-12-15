import type { MetadataRoute } from "next";
import { robotsRules } from "@/src/lib/robots";

export default function robots(): MetadataRoute.Robots {
  return robotsRules();
}
