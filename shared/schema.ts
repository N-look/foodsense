import { pgTable, text, serial, integer, boolean, timestamp } from "drizzle-orm/pg-core";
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

// Create insert schema for validation
export const insertInventoryItemSchema = createInsertSchema(inventoryItems)
  .omit({
    id: true,
    addedDate: true,
  })
  .extend({
    expiryDate: z.string().optional().transform(val => val ? new Date(val) : undefined),
  });

// Export types
export type InsertInventoryItem = z.infer<typeof insertInventoryItemSchema>;
export type InventoryItem = typeof inventoryItems.$inferSelect;

// Users table with enhanced fields
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name"),
  email: text("email").unique(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertUserSchema = createInsertSchema(users)
  .omit({ id: true, createdAt: true })
  .extend({
    password: z.string().min(6, "Password must be at least 6 characters"),
    email: z.string().email("Please enter a valid email address"),
    name: z.string().min(2, "Name must be at least 2 characters"),
  });

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
