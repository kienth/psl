import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const root = basePath ? `${basePath}/` : "/";

  return {
    name: "PSL Cooperative",
    short_name: "PSL Coop",
    description:
      "Cooperative member shares, loans, approval workflows, and statements.",
    start_url: `${root}member/`,
    scope: root,
    display: "standalone",
    orientation: "portrait",
    background_color: "#f5f7fa",
    theme_color: "#0f766e",
    icons: [
      {
        src: `${basePath}/icons/icon-192.png`,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/icons/icon-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: `${basePath}/icons/icon-maskable-512.png`,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Member Portal",
        short_name: "Member",
        url: `${root}member/`,
        icons: [{ src: `${basePath}/icons/icon-192.png`, sizes: "192x192" }],
      },
      {
        name: "Admin Dashboard",
        short_name: "Admin",
        url: root,
        icons: [{ src: `${basePath}/icons/icon-192.png`, sizes: "192x192" }],
      },
    ],
  };
}
