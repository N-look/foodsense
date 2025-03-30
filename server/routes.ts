import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertInventoryItemSchema, insertPastRecipeSchema } from "@shared/schema";
import { fromZodError } from "zod-validation-error";
import axios from "axios";
import Anthropic from "@anthropic-ai/sdk";
import { setupAuth } from "./auth";

// Anthropic API setup for Claude
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Set up authentication routes
  setupAuth(app);
  
  // Middleware to check if user is authenticated
  const ensureAuthenticated = (req: Request, res: Response, next: NextFunction) => {
    if (req.isAuthenticated()) {
      return next();
    }
    res.status(401).json({ message: "Unauthorized" });
  };
  // API routes for inventory management
  app.get("/api/inventory", async (req: Request, res: Response) => {
    try {
      const location = req.query.location as string | undefined;
      const expiring = req.query.expiring === 'true';
      const days = parseInt(req.query.days as string) || 7; // Default 7 days for expiring items
      
      let items;
      if (location) {
        items = await storage.getInventoryItemsByLocation(location);
      } else {
        items = await storage.getInventoryItems();
      }

      // Filter for expiring items if requested
      if (expiring) {
        const now = new Date();
        const cutoffDate = new Date();
        cutoffDate.setDate(now.getDate() + days);
        
        items = items.filter(item => {
          if (!item.expiryDate) return false;
          
          const expiryDate = new Date(item.expiryDate);
          return expiryDate <= cutoffDate && expiryDate >= now;
        });
      }

      res.json(items);
    } catch (err) {
      console.error("Error fetching inventory:", err);
      res.status(500).json({ message: "Failed to fetch inventory items" });
    }
  });

  app.get("/api/inventory/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const item = await storage.getInventoryItemById(id);

      if (!item) {
        return res.status(404).json({ message: "Item not found" });
      }

      res.json(item);
    } catch (err) {
      console.error("Error fetching inventory item:", err);
      res.status(500).json({ message: "Failed to fetch inventory item" });
    }
  });

  app.post("/api/inventory", async (req: Request, res: Response) => {
    try {
      const validationResult = insertInventoryItemSchema.safeParse(req.body);

      if (!validationResult.success) {
        const errorMessage = fromZodError(validationResult.error).message;
        return res.status(400).json({ message: errorMessage });
      }

      const itemData = validationResult.data;

      // Check if an item with the same name already exists
      const existingItem = await storage.getInventoryItemByName(itemData.name);

      if (existingItem && existingItem.location === itemData.location) {
        // If item exists, update quantity instead of creating a new one
        let newQuantity = parseFloat(existingItem.quantity || "0");
        const additionalQuantity = parseFloat(itemData.quantity || "1");

        // Add the quantities
        newQuantity += additionalQuantity;

        // Update the existing item with the new quantity
        const updatedItem = await storage.updateInventoryItem(existingItem.id, {
          ...itemData,
          quantity: newQuantity.toString(),
        });

        if (updatedItem) {
          return res.status(200).json({
            ...updatedItem,
            quantityUpdated: true,
            previousQuantity: existingItem.quantity,
          });
        }
      }

      // If no existing item or update failed, create a new item
      const item = await storage.createInventoryItem(itemData);
      res.status(201).json(item);
    } catch (err) {
      console.error("Error creating inventory item:", err);
      res.status(500).json({ message: "Failed to create inventory item" });
    }
  });

  app.put("/api/inventory/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const validationResult = insertInventoryItemSchema
        .partial()
        .safeParse(req.body);

      if (!validationResult.success) {
        const errorMessage = fromZodError(validationResult.error).message;
        return res.status(400).json({ message: errorMessage });
      }

      const updatedItem = await storage.updateInventoryItem(
        id,
        validationResult.data,
      );

      if (!updatedItem) {
        return res.status(404).json({ message: "Item not found" });
      }

      res.json(updatedItem);
    } catch (err) {
      console.error("Error updating inventory item:", err);
      res.status(500).json({ message: "Failed to update inventory item" });
    }
  });

  app.delete("/api/inventory/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const success = await storage.deleteInventoryItem(id);

      if (!success) {
        return res.status(404).json({ message: "Item not found" });
      }

      res.status(204).send();
    } catch (err) {
      console.error("Error deleting inventory item:", err);
      res.status(500).json({ message: "Failed to delete inventory item" });
    }
  });

  // Image recognition API endpoint using Claude
  app.post("/api/recognize", async (req: Request, res: Response) => {
    try {
      let { imageBase64 } = req.body;

      if (!imageBase64) {
        return res.status(400).json({ message: "Image data is required" });
      }

      // Ensure we have a properly formatted base64 image string
      // The Anthropic API expects the base64 data without the data URL prefix
      let imageData: string;

      try {
        // If the incoming data has a data URL prefix, remove it
        if (
          typeof imageBase64 === "string" &&
          imageBase64.includes("base64,")
        ) {
          imageData = imageBase64.split("base64,")[1];
        } else {
          // If it's already just base64 data, use it as is
          imageData = imageBase64.replace(/^data:image\/\w+;base64,/, "");
        }

        // Quick validation check for base64 format
        if (!/^[A-Za-z0-9+/=]+$/.test(imageData)) {
          console.warn("Image data doesn't appear to be valid base64");
          return res.status(400).json({ message: "Invalid image data format" });
        }
      } catch (err) {
        console.error("Error processing image data:", err);
        return res.status(400).json({ message: "Invalid image data format" });
      }

      console.log("Processing image recognition request with Claude AI");

      // Create prompt for Claude with the image
      const message = await anthropic.messages.create({
        model: "claude-3-7-sonnet-20250219", // the newest Anthropic model is "claude-3-7-sonnet-20250219" which was released February 24, 2025
        max_tokens: 1000,
        system:
          "You are a food recognition system. You will receive an image of a fridge or cabinet contents. Identify individual food items in the image and estimate their quantities when possible. Return ONLY a JSON array of objects with format [{name: string, confidence: number, quantity: string, unit: string}]. Confidence should be 1-100 based on how certain you are. Quantity should be a number as string. Unit should be the appropriate measurement unit or empty if not applicable. Do not include any explanation or notes.",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: "image/jpeg",
                  data: imageData,
                },
              },
              {
                type: "text",
                text: "Identify all visible food items in this image, including quantities where possible. For example: 6 eggs, 1 gallon of milk, 2 lbs of apples. Return ONLY a JSON array of objects with name, confidence, quantity, and unit fields.",
              },
            ],
          },
        ],
      });

      console.log("Claude AI response received");

      try {
        // Parse the JSON from Claude's response
        const responseBlock = message.content[0];

        // Type assertion to handle the response properly
        const responseText = (responseBlock as any).text as string;

        // Extract JSON array from the response (Claude might include some text)
        // Using a regex that works with ES2015
        const jsonMatch = responseText.match(/\[\s*\{[\s\S]*\}\s*\]/);

        if (!jsonMatch) {
          console.error(
            "No valid JSON found in Claude response:",
            responseText,
          );
          throw new Error("Failed to parse response from Claude");
        }

        const recognizedItems = JSON.parse(jsonMatch[0]);

        // Ensure names are lowercase for consistency and add default quantity/unit if missing
        const processedItems = recognizedItems.map((item: any) => ({
          ...item,
          name: item.name.toLowerCase(),
          quantity: item.quantity || "1",
          unit: item.unit || "",
        }));

        console.log(`Claude recognized ${processedItems.length} items`);

        res.json({ items: processedItems });
      } catch (parseError) {
        console.error("Error parsing Claude response:", parseError);

        // Fallback to a default response if parsing fails
        const fallbackItems = [
          {
            name: "unidentified item",
            confidence: 50,
            quantity: "1",
            unit: "",
          },
        ];

        console.log("Using fallback items due to parsing error");
        res.json({ items: fallbackItems });
      }
    } catch (err) {
      console.error("Error recognizing image with Claude:", err);
      res.status(500).json({ message: "Failed to analyze image" });
    }
  });

  // Recipe suggestion endpoint using Claude
  app.post("/api/recipe-suggestions", async (req: Request, res: Response) => {
    try {
      const { ingredients, focusIngredient, mealType, filters = {} } = req.body;
      
      // Extract filter options
      const { 
        simplicity = null, 
        budget = null,
        maxCalories = null,
        maxSugar = null,
        minProtein = null,
        maxCarbs = null
      } = filters;

      if (
        !ingredients ||
        !Array.isArray(ingredients) ||
        ingredients.length === 0
      ) {
        return res
          .status(400)
          .json({ message: "Ingredients list is required" });
      }

      // Get all inventory items for additional context
      const allInventoryItems = await storage.getInventoryItems();

      // Create a detailed inventory list with quantities
      const detailedInventory = allInventoryItems.map((item) => {
        const quantityStr = item.quantity
          ? `${item.quantity} ${item.unit || ""}`.trim()
          : "1";
        return `${item.name.toLowerCase()} (${quantityStr})`;
      });

      console.log("Processing recipe suggestion request with Claude AI");

      // Build prompt text based on whether we have focused ingredients
      let promptText = `I have ONLY these ingredients in my inventory (with quantities): ${detailedInventory.join(", ")}. IT'S CRITICAL that you ONLY suggest recipes that use ingredients from this exact list and in the quantities I have available. DO NOT include any ingredients I don't have.`;

      // If there's a focused ingredient(s), add a request to include it/them
      if (focusIngredient) {
        // Check if we have multiple ingredients (comma-separated)
        const focusIngredients = focusIngredient.split(",");

        if (focusIngredients.length > 1) {
          // Multiple focus ingredients
          const formattedIngredients = focusIngredients
            .map((ing: string) => `"${ing.trim()}"`)
            .join(", ");
          promptText += `\n\nI ABSOLUTELY NEED you to suggest 3 recipes that FEATURE these ingredients: ${formattedIngredients}. EACH recipe MUST use AT LEAST ONE of these focus ingredients as a PRIMARY component. To be very clear: DO NOT suggest recipes that do not prominently include at least one of these focus ingredients. Use ONLY the ingredients from my inventory list and respect the quantities I have available.`;
        } else {
          // Single focus ingredient
          promptText += `\n\nI ABSOLUTELY NEED you to suggest 3 recipes that FEATURE "${focusIngredient}" as a MAIN ingredient. To be very clear: DO NOT suggest any recipes that do not prominently include "${focusIngredient}" as a primary component. Use ONLY the ingredients from my inventory list and respect the quantities I have available.`;
        }
      } else {
        promptText += `\n\nPlease suggest 3 recipes I could make using ONLY these ingredients and respecting the quantities I have available.`;
      }
      
      // Add meal type to the prompt if specified
      if (mealType && mealType !== "any") {
        promptText += `\n\nPlease focus specifically on ${mealType} recipes.`;
      }
      
      // Add filter criteria to the prompt
      if (simplicity !== null || budget !== null || maxCalories !== null || 
          maxSugar !== null || minProtein !== null || maxCarbs !== null || 
          (mealType && mealType !== "any")) {
        
        promptText += "\n\nPlease follow these additional recipe preferences:";
        
        if (simplicity !== null) {
          const complexityLevel = simplicity <= 3 ? "very simple" : 
                                simplicity <= 6 ? "moderately complex" : "complex";
          promptText += `\n- Complexity: Create ${complexityLevel} recipes (${simplicity}/10 complexity level)`;
        }
        
        if (budget !== null) {
          const budgetLevel = budget === 1 ? "extremely budget-friendly" :
                             budget === 2 ? "inexpensive" :
                             budget === 3 ? "moderately priced" :
                             budget === 4 ? "somewhat premium" : "luxury";
          promptText += `\n- Budget: ${budgetLevel} recipes (${budget}/5 budget level)`;
        }
        
        if (maxCalories !== null) {
          promptText += `\n- Calories: Maximum ${maxCalories} calories per serving`;
        }
        
        if (maxSugar !== null) {
          promptText += `\n- Sugar: Maximum ${maxSugar}g of sugar per serving`;
        }
        
        if (minProtein !== null) {
          promptText += `\n- Protein: Minimum ${minProtein}g of protein per serving`;
        }
        
        if (maxCarbs !== null) {
          promptText += `\n- Carbs: Maximum ${maxCarbs}g of carbohydrates per serving`;
        }
        
        if (mealType && mealType !== "any") {
          promptText += `\n- Meal Type: ${mealType.charAt(0).toUpperCase() + mealType.slice(1)} recipes only`;
        }
      }

      promptText += ` Do not suggest any ingredients that aren't in my inventory list above, and do not suggest using more of an ingredient than I have. Keep recipes simple and practical.
                
                Return your response as a valid JSON array of recipe objects with these properties:
                - id: a unique string (use uuid-like format)
                - title: recipe name
                - description: brief description (1-2 sentences)
                - ingredients: array of ingredient amounts needed (include specific quantities, but ONLY using items from my inventory and respecting my available amounts)
                - usedInventoryItems: array of ingredient names that match my inventory items
                - cookTime: cooking time as a string (e.g. "30 min")
                - calories: approximate calories as a number
                - image: a URL to a high-quality, appetizing image of the EXACT dish from unsplash.com. Make sure the image URL looks like "https://images.unsplash.com/photo-[ID]?..." and is a real, valid URL to a food image that matches this exact recipe (not a generic food image). The images should be professional food photography that would make someone want to eat this dish.
                - youtubeVideoId: a string containing a YouTube video ID for a REAL, EXISTING instructional video that EXACTLY matches this recipe. This should be just the ID portion (e.g., "dQw4w9WgXcQ"), not the full URL. The video must show the preparation of this exact dish - search for "[recipe name] recipe" and choose a highly-viewed tutorial. Double-check that the ID is correct and points to a real YouTube cooking tutorial for this exact recipe.
                - isFavorite: set to false
                
                Return complete, valid JSON without any explanation text.`;

      // Generate recipe suggestions based on selected ingredients
      const message = await anthropic.messages.create({
        model: "claude-3-7-sonnet-20250219", // the newest Anthropic model is "claude-3-7-sonnet-20250219" which was released February 24, 2025
        max_tokens: 4000,
        system:
          "You are a cooking assistant that specializes in creating recipes STRICTLY from available ingredients ONLY. This is CRITICAL: You MUST respect ingredient quantities when suggesting recipes and ONLY use ingredients the user has in their inventory. Never suggest ingredients that aren't explicitly listed in the user's inventory, and never suggest using more of an ingredient than the user has available. Double-check all recipes to ensure they only use available ingredients before returning them.\n\nMOST IMPORTANTLY: If the user specifies a focused ingredient like 'rice', you MUST make that ingredient the PRIMARY component in EVERY recipe you suggest. Do NOT suggest recipes where the focused ingredient is merely a side component or garnish. If the user asks for recipes featuring rice, ALL recipes must prominently feature rice as a main component.\n\nALWAYS prioritize using specified focused ingredients and make them a central part of the dish. If the user requests recipes featuring specific ingredients, those MUST be included in all recipes as main components.\n\nFor each recipe, provide a valid YouTube video ID for an instructional cooking video that EXACTLY matches the recipe. When choosing a YouTube video ID, ALWAYS perform the following steps:\n1. Think about what specific recipe name you would search for (e.g., 'Classic French Omelette recipe')\n2. Choose a highly-viewed tutorial video for that EXACT recipe that shows clear step-by-step instructions\n3. Extract ONLY the ID portion from the YouTube URL (e.g., 'dQw4w9WgXcQ' from https://www.youtube.com/watch?v=dQw4w9WgXcQ)\n4. Double-check that the video ID is correct and working\nNEVER make up fake YouTube IDs! Only use real, existing videos that show how to make the EXACT dish you're suggesting.",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: promptText,
              },
            ],
          },
        ],
      });

      console.log("Claude AI recipe suggestions received");

      try {
        // Parse the JSON from Claude's response
        const responseBlock = message.content[0];

        // Type assertion to handle the response properly
        const responseText = (responseBlock as any).text as string;

        // Extract JSON array from the response
        const jsonMatch = responseText.match(/\[\s*\{[\s\S]*\}\s*\]/);

        if (!jsonMatch) {
          console.error(
            "No valid JSON found in Claude response:",
            responseText,
          );
          throw new Error("Failed to parse response from Claude");
        }

        const suggestedRecipes = JSON.parse(jsonMatch[0]);
        console.log(`Claude suggested ${suggestedRecipes.length} recipes`);
        
        // Verify that recipes only use ingredients from inventory
        const verifiedRecipes = [];
        
        // Helper function to check if ingredients are in inventory with comprehensive matching
        const isIngredientInInventory = (ingredient: string, inventoryItems: any[]) => {
          // Clean the ingredient text (remove quantities, units, etc)
          const cleanedIngredient = ingredient
            .replace(/^[\d\s\/.,]+(?:cups?|tablespoons?|teaspoons?|pounds?|ounces?|grams?|kilograms?|ml|liters?|pinch(?:es)?|dash(?:es)?|bunch(?:es)?|cloves?|head(?:s)?|to taste|optional|\(.*?\))*/i, '')
            .trim()
            .toLowerCase();
            
          // Remove common cooking terms that might interfere with matching
          const normalizedIngredient = cleanedIngredient
            .replace(/(fresh|frozen|cold|warm|hot|boiled|dried|dry|raw|cooked|chopped|diced|sliced|minced|grated|whole|peeled|unpeeled|skinless|boneless|organic|large|medium|small|ripe|optional|to taste)/g, '')
            .trim();
          
          // Convert to base form (remove plurality)
          const baseIngredient = normalizedIngredient
            .replace(/(?:s|es|ies)$/, '')
            .trim();
          
          // Helper function to normalize text even further by removing all non-alphanumeric characters
          const getAlphaNumericOnly = (text: string) => {
            return text.replace(/[^a-z0-9]/g, '');
          };
          
          // Get alphanumeric-only version of ingredient
          const alphaNumericIngredient = getAlphaNumericOnly(baseIngredient);
          
          // Try different matching strategies in order of preference
          
          // Strategy 1: Direct exact matches
          for (const item of inventoryItems) {
            const invName = item.name.toLowerCase().trim();
            if (invName === normalizedIngredient || invName === cleanedIngredient || 
                invName === baseIngredient) {
              return true;
            }
          }
          
          // Strategy 2: Base form matches (handle pluralization)
          for (const item of inventoryItems) {
            const invName = item.name.toLowerCase().trim();
            const baseInvName = invName.replace(/(?:s|es|ies)$/, '').trim();
            if (baseInvName === baseIngredient) {
              return true;
            }
          }
          
          // Strategy 3: Containment matches (one contains the other)
          for (const item of inventoryItems) {
            const invName = item.name.toLowerCase().trim();
            const baseInvName = invName.replace(/(?:s|es|ies)$/, '').trim();
            
            // Check if one string fully contains the other
            if (baseIngredient.includes(baseInvName) || baseInvName.includes(baseIngredient)) {
              return true;
            }
          }
          
          // Strategy 4: Word-based matching for multi-word ingredients
          if (baseIngredient.includes(' ')) {
            for (const item of inventoryItems) {
              const invName = item.name.toLowerCase().trim();
              const baseInvName = invName.replace(/(?:s|es|ies)$/, '').trim();
              
              // Look for significant word matches (words with length > 3)
              if (baseIngredient.split(/\s+/).some((word: string) => 
                  word.length > 3 && baseInvName.includes(word)) ||
                  baseInvName.split(/\s+/).some((word: string) => 
                  word.length > 3 && baseIngredient.includes(word))) {
                return true;
              }
            }
          }
          
          // Strategy 5: Alphanumeric comparison (ignoring spaces, hyphens, etc.)
          for (const item of inventoryItems) {
            const invName = item.name.toLowerCase().trim();
            const alphaNumericInvName = getAlphaNumericOnly(invName);
            
            if (alphaNumericInvName === alphaNumericIngredient ||
                alphaNumericInvName.includes(alphaNumericIngredient) ||
                alphaNumericIngredient.includes(alphaNumericInvName)) {
              return true;
            }
          }
          
          // Strategy 6: Initial character matching with similar length
          for (const item of inventoryItems) {
            const invName = item.name.toLowerCase().trim();
            
            // Match if first 3 characters match and lengths are within 3 characters of each other
            if (invName.length > 3 && 
                baseIngredient.length > 3 &&
                invName.substring(0, 3) === baseIngredient.substring(0, 3) &&
                Math.abs(invName.length - baseIngredient.length) <= 3) {
              return true;
            }
          }
          
          // Strategy 7: Common food types matching
          // Define common food categories and equivalents
          const foodCategories: Record<string, string[]> = {
            'vegetable': ['carrot', 'pepper', 'onion', 'garlic', 'tomato', 'potato', 'broccoli', 'spinach', 'lettuce', 'cucumber'],
            'fruit': ['apple', 'banana', 'orange', 'grape', 'berry', 'blueberry', 'strawberry', 'raspberry', 'blackberry', 'lemon', 'lime'],
            'meat': ['beef', 'chicken', 'pork', 'turkey', 'lamb', 'steak', 'bacon', 'sausage'],
            'dairy': ['milk', 'cheese', 'yogurt', 'butter', 'cream', 'egg']
          };
          
          // Check if the ingredient falls into a food category
          let ingredientCategory = '';
          for (const [category, foods] of Object.entries(foodCategories)) {
            if (foods.some(food => baseIngredient.includes(food))) {
              ingredientCategory = category;
              break;
            }
          }
          
          if (ingredientCategory) {
            // Find inventory items in the same category
            for (const item of inventoryItems) {
              const invName = item.name.toLowerCase().trim();
              const foods = foodCategories[ingredientCategory];
              if (foods.some(food => invName.includes(food))) {
                return true;
              }
            }
          }
          
          // No match found with any strategy
          console.log(`Could not find ingredient '${ingredient}' in inventory`);
          return false;
        };
        
        // Helper function to check if a recipe contains a focused ingredient
        const recipeContainsFocusIngredient = (recipe: any, focusIngredient: string): boolean => {
          if (!focusIngredient) return true; // No focus ingredient specified, so always pass
          
          const normalizedFocus = focusIngredient.toLowerCase().trim();
          
          // Check if any ingredient contains the focus ingredient name
          return recipe.ingredients.some((ingredient: string) => {
            const cleanedIngredient = ingredient
              .replace(/^[\d\s\/.,]+(?:cups?|tablespoons?|teaspoons?|pounds?|ounces?|grams?|kilograms?|ml|liters?|pinch(?:es)?|dash(?:es)?|bunch(?:es)?|cloves?|head(?:s)?|to taste|optional|\(.*?\))*/i, '')
              .trim()
              .toLowerCase();
              
            return cleanedIngredient.includes(normalizedFocus) || 
                   normalizedFocus.includes(cleanedIngredient);
          });
        };
        
        // Check each recipe
        for (const recipe of suggestedRecipes) {
          const missingIngredients = [];
          
          // Check each ingredient
          for (const ingredient of recipe.ingredients) {
            if (!isIngredientInInventory(ingredient, allInventoryItems)) {
              missingIngredients.push(ingredient);
            }
          }
          
          // Only add recipes that have all ingredients in inventory AND include the focus ingredient if specified
          if (missingIngredients.length === 0 && recipeContainsFocusIngredient(recipe, focusIngredient)) {
            // Recipe is fully verified - all ingredients are in inventory and it includes the focused ingredient
            verifiedRecipes.push(recipe);
          } else if (missingIngredients.length === 0) {
            // Log why we're excluding recipes without the focus ingredient
            console.log(`Recipe "${recipe.title}" is missing the focus ingredient: ${focusIngredient}`);
          } else {
            // Log the missing ingredients
            console.log(`Recipe "${recipe.title}" has missing ingredients: ${missingIngredients.join(", ")}`);
          }
        }
        
        // If we have verified recipes, return those, otherwise return all suggestions
        const recipesToReturn = verifiedRecipes.length > 0 ? verifiedRecipes : suggestedRecipes;
        console.log(`Returning ${recipesToReturn.length} verified recipes out of ${suggestedRecipes.length} suggestions`);
        
        res.json(recipesToReturn);
      } catch (parseError) {
        console.error("Error parsing Claude recipe suggestions:", parseError);
        res
          .status(500)
          .json({ message: "Failed to generate recipe suggestions" });
      }
    } catch (err) {
      console.error("Error generating recipe suggestions:", err);
      res
        .status(500)
        .json({ message: "Failed to generate recipe suggestions" });
    }
  });
  
  // API routes for past recipes
  app.get("/api/past-recipes", async (req: Request, res: Response) => {
    try {
      const recipes = await storage.getPastRecipes();
      res.json(recipes);
    } catch (err) {
      console.error("Error fetching past recipes:", err);
      res.status(500).json({ message: "Failed to fetch past recipes" });
    }
  });
  
  app.get("/api/past-recipes/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const recipe = await storage.getPastRecipeById(id);
      
      if (!recipe) {
        return res.status(404).json({ message: "Recipe not found" });
      }
      
      res.json(recipe);
    } catch (err) {
      console.error("Error fetching past recipe:", err);
      res.status(500).json({ message: "Failed to fetch past recipe" });
    }
  });
  
  app.post("/api/past-recipes", async (req: Request, res: Response) => {
    try {
      console.log("Received post request to /api/past-recipes with body:", JSON.stringify(req.body).substring(0, 200) + "...");
      
      // Check if we're receiving the new format with recipe and deductIngredients flag
      if (req.body.recipe && req.body.deductIngredients === true) {
        console.log("Processing recipe with deductIngredients flag set to true");
        
        // Extract recipe data
        const recipeData = req.body.recipe;
        const validationResult = insertPastRecipeSchema.safeParse(recipeData);
        
        if (!validationResult.success) {
          const errorMessage = fromZodError(validationResult.error).message;
          console.error("Validation error:", errorMessage);
          return res.status(400).json({ message: errorMessage });
        }
        
        // Save the recipe first
        const savedRecipe = await storage.createPastRecipe(validationResult.data);
        console.log("Recipe saved successfully with ID:", savedRecipe.id);
        
        // Process ingredients to deduct from inventory
        const deductedIngredients: Array<{name: string; quantityUsed: number; newQuantity: number}> = [];
        const ingredientsNotFound: string[] = [];
        
        // Get current inventory
        const inventoryItems = await storage.getInventoryItems();
        console.log(`Found ${inventoryItems.length} inventory items to match against`);
        
        // Helper function to find matching inventory item with comprehensive matching strategies
        const findMatchingInventoryItem = (ingredientText: string) => {
          // Normalize and clean the ingredient name
          const normalizedText = ingredientText.toLowerCase().trim();
          
          // Remove quantity and unit information that might be in the ingredient text
          const cleanedFromQuantities = normalizedText
            .replace(/^[\d\s\/.,]+(?:cups?|tablespoons?|teaspoons?|pounds?|ounces?|grams?|kilograms?|ml|liters?|pinch(?:es)?|dash(?:es)?|bunch(?:es)?|cloves?|head(?:s)?|to taste|optional|\(.*?\))*/i, '')
            .trim();
          
          // Remove common cooking modifiers and descriptors
          const cleanedFromModifiers = cleanedFromQuantities
            .replace(/(fresh|frozen|cold|warm|hot|boiled|dried|dry|raw|cooked|chopped|diced|sliced|minced|grated|whole|peeled|unpeeled|skinless|boneless|organic|large|medium|small|ripe|optional|to taste)/g, '')
            .trim();
            
          // Convert to base form (remove plurality)
          const baseText = cleanedFromModifiers
            .replace(/(?:s|es|ies)$/, '')
            .trim();
          
          // Helper function to normalize text even further by removing all non-alphanumeric characters
          const getAlphaNumericOnly = (text: string) => {
            return text.replace(/[^a-z0-9]/g, '');
          };
            
          // Try different matching strategies in order of preference
          
          // Strategy 1: Direct exact matches
          let matches = inventoryItems.filter(item => {
            const invName = item.name.toLowerCase().trim();
            return invName === normalizedText || invName === cleanedFromQuantities || 
                   invName === cleanedFromModifiers || invName === baseText;
          });
          
          // Strategy 2: Base form matches (handle pluralization)
          if (matches.length === 0) {
            matches = inventoryItems.filter(item => {
              const invName = item.name.toLowerCase().trim();
              const baseInvName = invName.replace(/(?:s|es|ies)$/, '').trim();
              return baseInvName === baseText;
            });
          }
          
          // Strategy 3: Containment matches (one contains the other)
          if (matches.length === 0) {
            matches = inventoryItems.filter(item => {
              const invName = item.name.toLowerCase().trim();
              const baseInvName = invName.replace(/(?:s|es|ies)$/, '').trim();
              
              // Check if one string fully contains the other
              return baseText.includes(baseInvName) || baseInvName.includes(baseText);
            });
          }
          
          // Strategy 4: Word-based matching for multi-word ingredients
          if (matches.length === 0 && baseText.includes(' ')) {
            matches = inventoryItems.filter(item => {
              const invName = item.name.toLowerCase().trim();
              const baseInvName = invName.replace(/(?:s|es|ies)$/, '').trim();
              
              // Look for significant word matches (words with length > 3)
              return baseText.split(/\s+/).some((word: string) => 
                word.length > 3 && baseInvName.includes(word)
              ) ||
              baseInvName.split(/\s+/).some((word: string) => 
                word.length > 3 && baseText.includes(word)
              );
            });
          }
          
          // Strategy 5: Alphanumeric comparison (removing spaces, hyphens, etc.)
          if (matches.length === 0) {
            const baseAlphaNumeric = getAlphaNumericOnly(baseText);
            matches = inventoryItems.filter(item => {
              const invName = item.name.toLowerCase().trim();
              const invAlphaNumeric = getAlphaNumericOnly(invName);
              
              // Check if the alphanumeric versions match
              return invAlphaNumeric === baseAlphaNumeric ||
                    invAlphaNumeric.includes(baseAlphaNumeric) ||
                    baseAlphaNumeric.includes(invAlphaNumeric);
            });
          }
          
          // Strategy 6: Initial character matching with similar length
          if (matches.length === 0) {
            matches = inventoryItems.filter(item => {
              const invName = item.name.toLowerCase().trim();
              
              // Match if first 3 characters match and lengths are within 3 characters of each other
              return invName.length > 3 && 
                     baseText.length > 3 &&
                     invName.substring(0, 3) === baseText.substring(0, 3) &&
                     Math.abs(invName.length - baseText.length) <= 3;
            });
          }
          
          // Strategy 7: Common food types matching
          if (matches.length === 0) {
            // Define common food categories and equivalents
            const foodCategories: Record<string, string[]> = {
              'vegetable': ['carrot', 'pepper', 'onion', 'garlic', 'tomato', 'potato', 'broccoli', 'spinach', 'lettuce', 'cucumber'],
              'fruit': ['apple', 'banana', 'orange', 'grape', 'berry', 'blueberry', 'strawberry', 'raspberry', 'blackberry', 'lemon', 'lime'],
              'meat': ['beef', 'chicken', 'pork', 'turkey', 'lamb', 'steak', 'bacon', 'sausage'],
              'dairy': ['milk', 'cheese', 'yogurt', 'butter', 'cream', 'egg']
            };
            
            // Check if the ingredient falls into a food category
            let ingredientCategory = '';
            for (const [category, foods] of Object.entries(foodCategories)) {
              if (foods.some(food => baseText.includes(food))) {
                ingredientCategory = category;
                break;
              }
            }
            
            if (ingredientCategory) {
              // Find inventory items in the same category
              matches = inventoryItems.filter(item => {
                const invName = item.name.toLowerCase().trim();
                const foods = foodCategories[ingredientCategory];
                return foods.some(food => invName.includes(food));
              });
            }
          }
          
          // Debug log
          console.log(`Matching '${ingredientText}' - Found ${matches.length} matches: ${matches.map(m => m.name).join(', ')}`);
          
          // If multiple matches found, return the one with the closest name length to the ingredient
          // This helps prevent matching "tomato" to "tomato sauce" when both are in inventory
          if (matches.length > 1) {
            return matches.sort((a, b) => {
              const aDiff = Math.abs(a.name.length - baseText.length);
              const bDiff = Math.abs(b.name.length - baseText.length);
              return aDiff - bDiff;
            })[0];
          }
          
          return matches.length > 0 ? matches[0] : null;
        };
        
        // Process each ingredient in the recipe
        for (const ingredientStr of recipeData.ingredients) {
          // Try to extract quantity and item name from ingredient string
          // Examples: "2 cups milk", "1/2 pound cheese", "3 large eggs"
          // This regex attempts to capture quantity, unit, and ingredient name
          const match = ingredientStr.match(/^([\d\/\.\s]+)(?:\s+([a-zA-Z]+))?\s+(.+)$/);
          
          if (match) {
            const [_, quantityStr, unit, itemName] = match;
            
            // Convert quantity string to number (handling fractions)
            let quantity = 0;
            if (quantityStr.includes("/")) {
              // Handle fractions like 1/2
              const parts = quantityStr.split("/");
              const numerator = parseFloat(parts[0].trim());
              const denominator = parseFloat(parts[1].trim());
              quantity = numerator / denominator;
            } else {
              quantity = parseFloat(quantityStr);
            }
            
            // Find matching inventory item
            const inventoryItem = findMatchingInventoryItem(itemName);
            
            if (inventoryItem) {
              // Get current quantity and convert to number
              const currentQuantity = parseFloat(inventoryItem.quantity || "0");
              
              // Calculate new quantity after deduction
              // Use at least 1 as the deduction amount if quantity is NaN or 0
              const deductionAmount = isNaN(quantity) || quantity === 0 ? 1 : quantity;
              const newQuantity = Math.max(0, currentQuantity - deductionAmount);
              
              // Update the inventory item
              console.log(`Updating inventory item ${inventoryItem.id} (${inventoryItem.name}) from ${currentQuantity} to ${newQuantity}`);
              await storage.updateInventoryItem(inventoryItem.id, {
                quantity: newQuantity.toString()
              });
              
              // Add to deducted ingredients list for reporting
              deductedIngredients.push({
                name: inventoryItem.name,
                quantityUsed: deductionAmount,
                newQuantity
              });
            } else {
              // Ingredient not found in inventory
              ingredientsNotFound.push(itemName);
            }
          } else {
            // If no quantity found, try matching the whole ingredient string
            const inventoryItem = findMatchingInventoryItem(ingredientStr);
            
            if (inventoryItem) {
              // Get current quantity
              const currentQuantity = parseFloat(inventoryItem.quantity || "0");
              
              // Deduct 1 unit by default
              const newQuantity = Math.max(0, currentQuantity - 1);
              
              // Update the inventory item
              console.log(`Updating inventory item ${inventoryItem.id} (${inventoryItem.name}) from ${currentQuantity} to ${newQuantity}`);
              await storage.updateInventoryItem(inventoryItem.id, {
                quantity: newQuantity.toString()
              });
              
              // Add to deducted ingredients list
              deductedIngredients.push({
                name: inventoryItem.name,
                quantityUsed: 1,
                newQuantity
              });
            } else {
              // Ingredient not found in inventory
              ingredientsNotFound.push(ingredientStr);
            }
          }
        }
        
        // Log the results of inventory deduction
        console.log(`Deduction complete. Deducted ${deductedIngredients.length} ingredients, couldn't find ${ingredientsNotFound.length} ingredients`);
        
        // Return the saved recipe along with ingredients deduction info
        return res.status(201).json({
          recipe: savedRecipe,
          inventory: {
            deductedIngredients,
            ingredientsNotFound
          }
        });
      } else {
        // Original handling without deducting ingredients
        const validationResult = insertPastRecipeSchema.safeParse(req.body);
        
        if (!validationResult.success) {
          const errorMessage = fromZodError(validationResult.error).message;
          return res.status(400).json({ message: errorMessage });
        }
        
        const recipe = await storage.createPastRecipe(validationResult.data);
        res.status(201).json(recipe);
      }
    } catch (err) {
      console.error("Error saving past recipe:", err);
      res.status(500).json({ message: "Failed to save past recipe" });
    }
  });
  
  app.delete("/api/past-recipes/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id);
      const success = await storage.deletePastRecipe(id);
      
      if (!success) {
        return res.status(404).json({ message: "Recipe not found" });
      }
      
      res.status(204).send();
    } catch (err) {
      console.error("Error deleting past recipe:", err);
      res.status(500).json({ message: "Failed to delete past recipe" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
