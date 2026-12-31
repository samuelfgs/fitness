import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
  uniqueIndex,
  boolean,
  integer,
  jsonb,
  date,
  real,
} from "drizzle-orm/pg-core";

export const activities = pgTable("activities", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 50 }).notNull().unique(), // e.g., 'tennis', 'running'
  icon: varchar("icon", { length: 50 }), // Lucide icon name
  color: varchar("color", { length: 100 }), // Tailwind color class
  fields: jsonb("fields"), // Schema for custom form fields
  garminTypeKey: varchar("garmin_type_key", { length: 100 }), // e.g., 'running', 'lap_swimming'
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const workouts = pgTable(
  "workouts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    activityId: uuid("activity_id").references(() => activities.id),
    duration: integer("duration"), // in minutes
    calories: integer("calories"),
    startedAt: timestamp("started_at"),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    details: jsonb("details"), // For custom fields like { type: "aula" | "jogo" }
    description: text("description"),
    source: varchar("source", { length: 32 }).notNull().default("manual"), // 'manual' | 'garmin'
    externalId: varchar("external_id", { length: 128 }),
    activeCalories: integer("active_calories"),
    distanceMeters: integer("distance_meters"),
    elevationGainMeters: integer("elevation_gain_meters"),
    avgHeartRate: integer("avg_heart_rate"),
    maxHeartRate: integer("max_heart_rate"),
    avgSpeedMps: real("avg_speed_mps"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_workouts_user_id").on(table.userId),
    activityIdIdx: index("idx_workouts_activity_id").on(table.activityId),
    userSourceExternalUq: uniqueIndex("uq_workouts_user_source_external").on(
      table.userId,
      table.source,
      table.externalId
    ),
  })
);

export const exercises = pgTable(
  "exercises",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workoutId: uuid("workout_id").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    sets: integer("sets"),
    reps: integer("reps"),
    weight: integer("weight"), // in grams or whatever unit
    notes: text("notes"),
    order: integer("order").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    workoutIdIdx: index("idx_exercises_workout_id").on(table.workoutId),
  })
);

export const weightMeasurements = pgTable(
  "weight_measurements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    weight: integer("weight"), // stored in grams
    isReference: boolean("is_reference").default(false),
    date: timestamp("date").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_weight_measurements_user_id").on(table.userId),
  })
);

export const waterLogs = pgTable(
  "water_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    amount: integer("amount").notNull(), // stored in ml
    date: timestamp("date").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_water_logs_user_id").on(table.userId),
  })
);

export const stepsLogs = pgTable(
  "steps_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    count: integer("count").notNull(),
    date: timestamp("date").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_steps_logs_user_id").on(table.userId),
  })
);

export const foodLogs = pgTable(
  "food_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    mealName: varchar("meal_name", { length: 255 }).notNull(),
    rawText: text("raw_text"),
    content: jsonb("content").notNull(), // Detailed items
    totalCalories: integer("total_calories").notNull(),
    totalProtein: integer("total_protein"),
    totalCarbs: integer("total_carbs"),
    totalFat: integer("total_fat"),
    date: timestamp("date").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_food_logs_user_id").on(table.userId),
  })
);

export const registeredFoods = pgTable(
  "registered_foods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    servingSize: varchar("serving_size", { length: 255 }), // e.g., "100g", "1 cup"
    calories: integer("calories").notNull(),
    protein: integer("protein"),
    carbs: integer("carbs"),
    fat: integer("fat"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_registered_foods_user_id").on(table.userId),
  })
);

export const progressPhotos = pgTable(
  "progress_photos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    frontUrl: text("front_url"),
    backUrl: text("back_url"),
    sideLeftUrl: text("side_left_url"),
    sideRightUrl: text("side_right_url"),
    date: timestamp("date").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdIdx: index("idx_progress_photos_user_id").on(table.userId),
  })
);

export const profiles = pgTable("profiles", {
  id: uuid("id").primaryKey(), // Match auth.users id
  age: integer("age"),
  height: integer("height"), // in cm
  desiredWeight: integer("desired_weight"), // in grams
  weightReference: varchar("weight_reference", { length: 50 }).default(
    "previous"
  ), // 'previous', 'starting', 'desired', 'selected'
  kcalGoal: integer("kcal_goal"),
  waterGoal: integer("water_goal").default(2000), // in ml
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const integrationConnections = pgTable(
  "integration_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    provider: varchar("provider", { length: 50 }).notNull(), // 'garmin_personal'
    status: varchar("status", { length: 32 }).notNull().default("active"), // 'active' | 'error' | 'disconnected'
    apiKey: text("api_key"), // optional personal API key stored for convenience in single-user app
    accessToken: text("access_token"), // cached 24h Bearer JWT
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    keyExpiresAt: timestamp("key_expires_at", { withTimezone: true }),
    lastSyncAt: timestamp("last_sync_at", { withTimezone: true }),
    lastError: text("last_error"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userProviderUq: uniqueIndex("uq_conn_user_provider").on(
      table.userId,
      table.provider
    ),
  })
);

export const dailyHealthSummaries = pgTable(
  "daily_health_summaries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    localDate: date("local_date").notNull(), // YYYY-MM-DD in user timezone
    steps: integer("steps"),
    stepsGoal: integer("steps_goal"),
    distanceMeters: integer("distance_meters"),
    activeCalories: integer("active_calories"),
    basalCalories: integer("basal_calories"),
    totalCalories: integer("total_calories"),
    restingHr: integer("resting_hr"),
    minHr: integer("min_hr"),
    maxHr: integer("max_hr"),
    moderateIntensityMin: integer("moderate_intensity_min"),
    vigorousIntensityMin: integer("vigorous_intensity_min"),
    avgStress: integer("avg_stress"),
    maxStress: integer("max_stress"),
    bodyBatteryHigh: integer("body_battery_high"),
    bodyBatteryLow: integer("body_battery_low"),
    bodyBatteryCharged: integer("body_battery_charged"),
    bodyBatteryDrained: integer("body_battery_drained"),
    bodyBatteryLatest: integer("body_battery_latest"),
    avgSpo2: real("avg_spo2"),
    lowestSpo2: real("lowest_spo2"),
    avgRespiration: real("avg_respiration"),
    source: varchar("source", { length: 32 }).notNull().default("garmin"),
    rawPayload: jsonb("raw_payload"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    userDateUq: uniqueIndex("uq_daily_health_user_date").on(
      table.userId,
      table.localDate
    ),
  })
);

export const syncRuns = pgTable(
  "sync_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").notNull(),
    provider: varchar("provider", { length: 50 }).notNull(),
    trigger: varchar("trigger", { length: 32 }).notNull(), // 'manual' | 'auto' | 'cron' | 'backfill'
    status: varchar("status", { length: 32 }).notNull(), // 'running' | 'success' | 'error'
    startedAt: timestamp("started_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    summariesUpserted: integer("summaries_upserted").notNull().default(0),
    workoutsUpserted: integer("workouts_upserted").notNull().default(0),
    errorMessage: text("error_message"),
  },
  (table) => ({
    userStartedIdx: index("idx_sync_runs_user_started").on(
      table.userId,
      table.startedAt
    ),
  })
);

export type Activity = typeof activities.$inferSelect;
export type NewActivity = typeof activities.$inferInsert;
export type Workout = typeof workouts.$inferSelect;
export type NewWorkout = typeof workouts.$inferInsert;
export type Exercise = typeof exercises.$inferSelect;
export type NewExercise = typeof exercises.$inferInsert;
export type WeightMeasurement = typeof weightMeasurements.$inferSelect;
export type NewWeightMeasurement = typeof weightMeasurements.$inferInsert;
export type WaterLog = typeof waterLogs.$inferSelect;
export type NewWaterLog = typeof waterLogs.$inferInsert;
export type StepsLog = typeof stepsLogs.$inferSelect;
export type NewStepsLog = typeof stepsLogs.$inferInsert;
export type FoodLog = typeof foodLogs.$inferSelect;
export type NewFoodLog = typeof foodLogs.$inferInsert;
export type RegisteredFood = typeof registeredFoods.$inferSelect;
export type NewRegisteredFood = typeof registeredFoods.$inferInsert;
export type ProgressPhoto = typeof progressPhotos.$inferSelect;
export type NewProgressPhoto = typeof progressPhotos.$inferInsert;
export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
export type IntegrationConnection =
  typeof integrationConnections.$inferSelect;
export type NewIntegrationConnection =
  typeof integrationConnections.$inferInsert;
export type DailyHealthSummary = typeof dailyHealthSummaries.$inferSelect;
export type NewDailyHealthSummary = typeof dailyHealthSummaries.$inferInsert;
export type SyncRun = typeof syncRuns.$inferSelect;
export type NewSyncRun = typeof syncRuns.$inferInsert;
