import { inventoryItems, type InventoryItem, type InsertInventoryItem, users, type User, type InsertUser } from "@shared/schema";
import session from "express-session";
import memorystore from "memorystore";

// Create store
const MemoryStore = memorystore(session);

// Storage interface for inventory management
export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Session store for authentication
  sessionStore: session.Store;
  
  // Inventory methods
  getInventoryItems(): Promise<InventoryItem[]>;
  getInventoryItemById(id: number): Promise<InventoryItem | undefined>;
  getInventoryItemsByLocation(location: string): Promise<InventoryItem[]>;
  getInventoryItemByName(name: string): Promise<InventoryItem | undefined>;
  createInventoryItem(item: InsertInventoryItem): Promise<InventoryItem>;
  updateInventoryItem(id: number, item: Partial<InsertInventoryItem>): Promise<InventoryItem | undefined>;
  deleteInventoryItem(id: number): Promise<boolean>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private inventory: Map<number, InventoryItem>;
  userCurrentId: number;
  inventoryCurrentId: number;
  sessionStore: session.Store;

  constructor() {
    this.users = new Map();
    this.inventory = new Map();
    this.userCurrentId = 1;
    this.inventoryCurrentId = 1;
    
    // Create memory store for sessions
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }
  
  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.userCurrentId++;
    const createdAt = new Date();
    const user: User = { 
      ...insertUser, 
      id,
      createdAt 
    };
    this.users.set(id, user);
    return user;
  }

  // Inventory methods
  async getInventoryItems(): Promise<InventoryItem[]> {
    return Array.from(this.inventory.values());
  }

  async getInventoryItemById(id: number): Promise<InventoryItem | undefined> {
    return this.inventory.get(id);
  }

  async getInventoryItemsByLocation(location: string): Promise<InventoryItem[]> {
    return Array.from(this.inventory.values()).filter(
      (item) => item.location === location,
    );
  }

  async getInventoryItemByName(name: string): Promise<InventoryItem | undefined> {
    // Find an item with the exact name (case-insensitive)
    return Array.from(this.inventory.values()).find(
      (item) => item.name.toLowerCase() === name.toLowerCase(),
    );
  }

  async createInventoryItem(insertItem: InsertInventoryItem): Promise<InventoryItem> {
    const id = this.inventoryCurrentId++;
    const addedDate = new Date();
    
    // Ensure all required fields have non-undefined values
    const processedItem = {
      ...insertItem,
      quantity: insertItem.quantity || null,
      unit: insertItem.unit || null,
      imageUrl: insertItem.imageUrl || null,
      confidence: insertItem.confidence || null,
      expiryDate: insertItem.expiryDate || null
    };
    
    const item: InventoryItem = { 
      ...processedItem, 
      id, 
      addedDate 
    };
    
    this.inventory.set(id, item);
    return item;
  }

  async updateInventoryItem(id: number, updateItem: Partial<InsertInventoryItem>): Promise<InventoryItem | undefined> {
    const existingItem = this.inventory.get(id);
    if (!existingItem) {
      return undefined;
    }
    
    // Process the update data to ensure type consistency
    const processedUpdate: Partial<InventoryItem> = {};
    
    // Copy fields from the update object, ensuring they have correct types
    if ('name' in updateItem) processedUpdate.name = updateItem.name;
    if ('location' in updateItem) processedUpdate.location = updateItem.location;
    if ('quantity' in updateItem) processedUpdate.quantity = updateItem.quantity ?? null;
    if ('unit' in updateItem) processedUpdate.unit = updateItem.unit ?? null;
    if ('imageUrl' in updateItem) processedUpdate.imageUrl = updateItem.imageUrl ?? null;
    if ('confidence' in updateItem) processedUpdate.confidence = updateItem.confidence ?? null;
    if ('expiryDate' in updateItem) processedUpdate.expiryDate = updateItem.expiryDate ?? null;
    
    // Create the updated item with proper typing
    const updatedItem: InventoryItem = { ...existingItem, ...processedUpdate };
    this.inventory.set(id, updatedItem);
    return updatedItem;
  }

  async deleteInventoryItem(id: number): Promise<boolean> {
    return this.inventory.delete(id);
  }
}

// Export singleton instance of storage
export const storage = new MemStorage();
