import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Define food item storage locations
export enum Location {
  Fridge = "Fridge",
  Cabinet = "Cabinet",
}

// Define the inventory item table
export const inventoryItems = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location", { enum: ["Fridge", "Cabinet"] }).notNull(),
  quantity: text("quantity").default("1"),
  unit: text("unit").default(""),
  imageUrl: text("image_url"),
  confidence: integer("confidence"), // confidence level from vision API (0-100)
  addedDate: timestamp("added_date").notNull().defaultNow(),
  expiryDate: timestamp("expiry_date"),
});

// Define the past recipes table
export const pastRecipes = pgTable("past_recipes", {
  id: serial("id").primaryKey(),
  recipeId: text("recipe_id").notNull(), // ID from the original recipe object
  title: text("title").notNull(),
  description: text("description"),
  image: text("image_url"),
  cookTime: text("cook_time"),
  calories: integer("calories"),
  ingredients: jsonb("ingredients").notNull().$type<string[]>(), // List of ingredients used
  steps: jsonb("steps").$type<string[]>(), // Optional steps
  youtubeVideoId: text("youtube_video_id"),
  usedDate: timestamp("used_date").notNull().defaultNow(),
});

// Create insert schema for validation
export const insertInventoryItemSchema = createInsertSchema(inventoryItems)
  .omit({
    id: true,
    addedDate: true,
  })
  .extend({
    expiryDate: z.string().optional().transform(val => val ? new Date(val) : undefined),
  });

// Create insert schema for past recipes
export const insertPastRecipeSchema = createInsertSchema(pastRecipes)
  .omit({
    id: true,
    usedDate: true,
  });

// Export types
export type InsertInventoryItem = z.infer<typeof insertInventoryItemSchema>;
export type InventoryItem = typeof inventoryItems.$inferSelect;
export type InsertPastRecipe = z.infer<typeof insertPastRecipeSchema>;
export type PastRecipe = typeof pastRecipes.$inferSelect;

// Users table with extended fields
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
  name: true,
  email: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
