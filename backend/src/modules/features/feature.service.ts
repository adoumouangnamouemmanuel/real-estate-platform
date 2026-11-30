import { prisma } from "../../config/prisma.js";
export async function getFeatures(category?: string) {
  const rows = await prisma.feature.findMany({
    where: category
      ? { propertyCategories: { has: category.toLowerCase() } }
      : {},
    orderBy: { featureName: "asc" },
  });
  return rows.map((f) => ({
    id: f.id,
    name: f.featureName,
    category: f.category ?? "",
    iconName: f.iconName ?? "circle",
    propertyCategories: f.propertyCategories,
  }));
}
export async function getFeatureByName(name: string) {
  return (
    (await getFeatures()).find(
      (f) => f.name.toLowerCase() === name.toLowerCase(),
    ) ?? null
  );
}
