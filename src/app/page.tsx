import { PortfolioApp } from "@/components/PortfolioApp";
import { listProjectsWithMeta } from "@/lib/projects-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { projects, storageMode } = await listProjectsWithMeta();
  return (
    <PortfolioApp
      initialProjects={projects}
      initialStorageMode={storageMode}
    />
  );
}
