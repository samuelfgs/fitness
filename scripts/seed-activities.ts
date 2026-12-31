import dotenv from "dotenv";
import path from "path";

// Load env vars before importing db
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

async function main() {
  const { db } = await import("../lib/db");
  const { activities } = await import("../lib/db/schema");

  const standardFields = [
    {
      name: "startedAt",
      label: "Início",
      type: "datetime-local",
      required: true,
      icon: "Calendar",
      color: "text-green-500",
    },
    {
      name: "duration",
      label: "Duração",
      type: "number",
      required: true,
      suffix: "min",
      icon: "Clock",
      color: "text-blue-500",
    },
    {
      name: "calories",
      label: "Calorias",
      type: "number",
      required: false,
      suffix: "kcal",
      icon: "Flame",
      color: "text-orange-500",
    },
    {
      name: "notes",
      label: "Notas",
      type: "textarea",
      required: false,
      icon: "StickyNote",
      color: "text-muted-foreground",
    },
  ];

  const seeds = [
    {
      name: "Tênis",
      slug: "tennis",
      icon: "Tennis",
      color: "text-yellow-500 bg-yellow-500/10",
      garminTypeKey: "tennis",
      fields: [
        {
          name: "type",
          label: "Tipo",
          type: "radio",
          required: true,
          options: [
            { label: "Aula", value: "aula" },
            { label: "Jogo", value: "jogo" },
          ],
        },
        ...standardFields,
      ],
    },
    {
      name: "Natação",
      slug: "swimming",
      icon: "Waves",
      color: "text-cyan-500 bg-cyan-500/10",
      garminTypeKey: "lap_swimming",
      fields: [...standardFields],
    },
    {
      name: "Corrida",
      slug: "running",
      icon: "Footprints",
      color: "text-orange-500 bg-orange-500/10",
      garminTypeKey: "running",
      fields: [...standardFields],
    },
    {
      name: "Musculação",
      slug: "weightlifting",
      icon: "Dumbbell",
      color: "text-stone-400 bg-stone-500/10",
      garminTypeKey: "strength_training",
      fields: [...standardFields],
    },
    {
      name: "Ciclismo",
      slug: "cycling",
      icon: "Bike",
      color: "text-blue-500 bg-blue-500/10",
      garminTypeKey: "cycling",
      fields: [...standardFields],
    },
    {
      name: "Caminhada",
      slug: "walking",
      icon: "Footprints",
      color: "text-emerald-500 bg-emerald-500/10",
      garminTypeKey: "walking",
      fields: [...standardFields],
    },
    {
      name: "HIIT",
      slug: "hiit",
      icon: "Flame",
      color: "text-red-500 bg-red-500/10",
      garminTypeKey: "hiit",
      fields: [...standardFields],
    },
    {
      name: "Yoga",
      slug: "yoga",
      icon: "Activity",
      color: "text-purple-500 bg-purple-500/10",
      garminTypeKey: "yoga",
      fields: [...standardFields],
    },
    {
      name: "Outro",
      slug: "other",
      icon: "MoreHorizontal",
      color: "text-gray-400 bg-gray-500/10",
      garminTypeKey: "other",
      fields: [...standardFields],
    },
  ];

  console.log("Seeding activities...");

  for (const seed of seeds) {
    await db
      .insert(activities)
      .values(seed)
      .onConflictDoUpdate({
        target: activities.slug,
        set: seed,
      });
    console.log(`Seeded ${seed.name}`);
  }

  console.log("Done!");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
