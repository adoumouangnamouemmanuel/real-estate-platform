/**
 * database/seeds/locations.seed.ts
 *
 * Curated City/District suggestions for the Burkina Faso pilot, Ghana and Cameroon.
 * Custom listing places are stored on the listing, without expanding this catalogue.
 */

import { PrismaClient } from "@prisma/client";

export interface SeededLocations {
  cities: { id: string; name: string }[];
  districts: { id: string; cityId: string; name: string }[];
}

const CITY_DEFINITIONS = [
  {
    countryCode: "GH",
    name: "Accra",
    districts: ["Osu", "East Legon", "Airport Residential", "Dansoman"],
  },
  {
    countryCode: "GH",
    name: "Kumasi",
    districts: ["Adum", "Asokwa", "Nhyiaeso", "Suame"],
  },
  {
    countryCode: "GH",
    name: "Takoradi",
    districts: ["Sekondi", "Effia", "Anaji"],
  },
  {
    countryCode: "GH",
    name: "Tema",
    districts: ["Community 1", "Community 4", "Community 25"],
  },
  {
    countryCode: "BF",
    name: "Ouagadougou",
    districts: [
      "Zone du Bois",
      "Koulouba",
      "Gounghin",
      "Ouaga 2000",
      "Zogona",
      "Wemtenga",
      "Dassasgho",
      "Paspanga",
      "Samandin",
      "Patte d’Oie",
      "Kossodo",
      "Cissin",
      "Tanghin",
    ],
  },
  {
    countryCode: "BF",
    name: "Bobo-Dioulasso",
    districts: ["Dafra", "Accart-Ville", "Sikasso-Cira"],
  },
  ...[
    "Koudougou",
    "Banfora",
    "Ouahigouya",
    "Kaya",
    "Tenkodogo",
    "Fada N’Gourma",
    "Dédougou",
    "Gaoua",
    "Ziniaré",
    "Dori",
    "Manga",
  ].map((name) => ({ countryCode: "BF", name, districts: [] as string[] })),
  ...["Tamale", "Cape Coast", "Sunyani", "Koforidua", "Ho"].map((name) => ({
    countryCode: "GH",
    name,
    districts: [] as string[],
  })),
  ...["Douala", "Yaoundé"].map((name) => ({
    countryCode: "CM",
    name,
    districts: [] as string[],
  })),
];

export async function seedLocations(
  prisma: PrismaClient,
): Promise<SeededLocations> {
  const cities: SeededLocations["cities"] = [];
  const districts: SeededLocations["districts"] = [];

  for (const cityDef of CITY_DEFINITIONS) {
    const city = await prisma.city.upsert({
      where: { name: cityDef.name },
      update: { countryCode: cityDef.countryCode },
      create: { name: cityDef.name, countryCode: cityDef.countryCode },
    });
    cities.push({ id: city.id, name: city.name });

    for (const districtName of cityDef.districts) {
      const district = await prisma.district.upsert({
        where: { cityId_name: { cityId: city.id, name: districtName } },
        update: {},
        create: { cityId: city.id, name: districtName },
      });
      districts.push({ id: district.id, cityId: city.id, name: district.name });
    }
  }

  return { cities, districts };
}
