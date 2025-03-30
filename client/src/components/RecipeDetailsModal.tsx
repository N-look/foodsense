import { useState } from "react";
import { useLocation } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Heart, Clock, Flame, Share2, ChefHat, ArrowRight, Check, ExternalLink, Bookmark } from "lucide-react";
import { capitalizeWords } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface RecipeDetailsModalProps {
  recipe: {
    id: string;
    title: string;
    description: string;
    ingredients: string[];
    usedInventoryItems: string[];
    cookTime: string;
    calories: number;
    image: string;
    isFavorite: boolean;
    // Additional nutritional info fields
    nutrition?: {
      protein?: number;
      fat?: number;
      carbs?: number;
      fiber?: number;
      sugar?: number;
      sodium?: number;
    };
    // Preparation steps
    steps?: string[];
    // YouTube video ID
    youtubeVideoId?: string;
  };
  focusIngredient?: string | null;
  // Control for external open/close (optional)
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function RecipeDetailsModal({ 
  recipe, 
  focusIngredient,
  open,
  onOpenChange
}: RecipeDetailsModalProps) {
  // Use external state if provided, otherwise use internal state
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;
  
  const [isFavorite, setIsFavorite] = useState(recipe.isFavorite);
  const [, navigate] = useLocation();
  
  // Generate unique nutrition info based on recipe properties
  const generateUniqueNutrition = () => {
    // Create a stronger hash from multiple recipe properties
    let hashString = "";
    
    // Include full recipe ID (not just first character)
    hashString += recipe.id;
    
    // Include title
    hashString += recipe.title;
    
    // Include description
    hashString += recipe.description;
    
    // Include ingredients
    recipe.ingredients.forEach((ingredient, index) => {
      hashString += ingredient + index;
    });
    
    // Generate a more unique seed value
    let seed = 0;
    for (let i = 0; i < hashString.length; i++) {
      seed = ((seed << 5) - seed) + hashString.charCodeAt(i);
      seed = seed & seed; // Convert to 32bit integer
    }
    
    // Make seed positive
    seed = Math.abs(seed);
    
    // Ingredient characteristics affect nutrition profile
    const hasEggs = recipe.ingredients.some(ing => 
      ing.toLowerCase().includes('egg'));
    const hasMeat = recipe.ingredients.some(ing => 
      ['beef', 'chicken', 'pork', 'meat', 'turkey', 'lamb', 'steak', 'bacon'].some(meat => 
        ing.toLowerCase().includes(meat)));
    const hasDairy = recipe.ingredients.some(ing => 
      ['milk', 'cheese', 'cream', 'yogurt', 'butter'].some(dairy => 
        ing.toLowerCase().includes(dairy)));
    const hasVegetables = recipe.ingredients.some(ing => 
      ['vegetable', 'spinach', 'broccoli', 'carrot', 'tomato', 'lettuce', 'kale'].some(veg => 
        ing.toLowerCase().includes(veg)));
    const hasFruit = recipe.ingredients.some(ing => 
      ['fruit', 'apple', 'orange', 'banana', 'berry', 'strawberry'].some(fruit => 
        ing.toLowerCase().includes(fruit)));
    
    // Base multipliers affected by recipe type
    let baseProteinMultiplier = 0.15;
    let baseFatMultiplier = 0.25;
    let baseCarbMultiplier = 0.4;
    let baseFiberMultiplier = 0.03;
    let baseSugarMultiplier = 0.08;
    
    // Adjust multipliers based on ingredients
    if (hasMeat || hasEggs) baseProteinMultiplier += 0.1;
    if (hasDairy || hasMeat) baseFatMultiplier += 0.08;
    if (hasVegetables) {
      baseFiberMultiplier += 0.04;
      baseCarbMultiplier += 0.05;
    }
    if (hasFruit) {
      baseSugarMultiplier += 0.06;
      baseFiberMultiplier += 0.02;
    }
    
    // Use seed to create variations within reasonable ranges
    const proteinMultiplier = baseProteinMultiplier + ((seed % 100) / 1000); 
    const fatMultiplier = baseFatMultiplier + ((seed % 91) / 1000);
    const carbMultiplier = baseCarbMultiplier + ((seed % 83) / 1000);
    const fiberMultiplier = baseFiberMultiplier + ((seed % 77) / 1000);
    const sugarMultiplier = baseSugarMultiplier + ((seed % 71) / 1000);
    const sodiumFactor = 0.4 + ((seed % 67) / 1000);
    
    // Calculate nutrient content based on recipe specifics
    const ingredientFactor = recipe.ingredients.length / 10;
    const calorieIntensity = recipe.calories / 500; // Normalize by typical meal size
    
    // Calculate final values with more variation
    return {
      protein: Math.max(5, Math.round(recipe.calories * proteinMultiplier / 4 * (1 + ingredientFactor * 0.2 * calorieIntensity))),
      fat: Math.max(3, Math.round(recipe.calories * fatMultiplier / 9 * (1 + ingredientFactor * 0.1 * calorieIntensity))),
      carbs: Math.max(10, Math.round(recipe.calories * carbMultiplier / 4 * (1 + ingredientFactor * 0.1 * calorieIntensity))),
      fiber: Math.max(1, Math.round(recipe.calories * fiberMultiplier / 2 * (1 + ingredientFactor * 0.3 * calorieIntensity))),
      sugar: Math.max(2, Math.round(recipe.calories * sugarMultiplier / 4 * (1 + ingredientFactor * 0.2 * calorieIntensity))),
      sodium: Math.max(150, Math.round(recipe.calories * sodiumFactor * (1 + ingredientFactor * 0.2 * calorieIntensity)))
    };
  };
  
  // Extract nutrition info with defaults that are recipe-specific
  const nutrition = recipe.nutrition || generateUniqueNutrition();

  // Generate placeholder steps if none provided
  const steps = recipe.steps || [
    `Prepare all ingredients for ${recipe.title}.`,
    "Combine main ingredients in a large bowl.",
    "Cook according to preference, ensuring proper temperatures.",
    "Plate and serve with garnish if desired."
  ];

  const { toast } = useToast();
  const [isMarkingAsUsed, setIsMarkingAsUsed] = useState(false);
  
  // Handle favorite toggling
  const toggleFavorite = () => {
    setIsFavorite(!isFavorite);
    // Here we'd typically update the server data
  };
  
  // Handle marking recipe as used
  const markAsUsed = async () => {
    try {
      setIsMarkingAsUsed(true);
      
      // Prepare recipe data for storing as "used"
      const pastRecipe = {
        recipeId: recipe.id,
        title: recipe.title,
        description: recipe.description,
        image: recipe.image,
        cookTime: recipe.cookTime,
        calories: recipe.calories,
        ingredients: recipe.ingredients,
        steps: recipe.steps || [],
        youtubeVideoId: recipe.youtubeVideoId || null
      };
      
      // Save to past recipes and deduct ingredients from inventory
      const response = await fetch('/api/past-recipes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          recipe: pastRecipe,
          deductIngredients: true // Flag to instruct backend to deduct ingredients
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error ${response.status}`);
      }
      
      const result = await response.json();
      
      // Define types for inventory processing
      interface DeductedIngredient {
        name: string;
        quantityUsed: number;
        newQuantity: number;
      }
      
      // Extract deducted ingredients information
      const inventory = result.inventory || { deductedIngredients: [], ingredientsNotFound: [] };
      const deductedIngredients: DeductedIngredient[] = inventory.deductedIngredients || [];
      const ingredientsNotFound: string[] = inventory.ingredientsNotFound || [];
      
      // Create a detailed list of deducted ingredients for the toast message
      let deductionMessage: React.ReactNode = null;
      if (deductedIngredients.length > 0) {
        // Construct a nicely formatted deduction summary 
        deductionMessage = (
          <div className="space-y-2 mt-1">
            <p>The following ingredients were deducted from your inventory:</p>
            <ul className="text-sm max-h-40 overflow-y-auto border rounded-md p-2 bg-slate-50">
              {deductedIngredients.map((item, index) => (
                <li key={index} className="flex justify-between py-1">
                  <span className="font-medium">{capitalizeWords(item.name)}</span>
                  <span className="text-red-600 font-medium">-{item.quantityUsed}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      }
      
      // Create a detailed warning for ingredients not found
      let notFoundMessage: React.ReactNode = null;
      if (ingredientsNotFound.length > 0) {
        notFoundMessage = (
          <div className="space-y-2 mt-1">
            <p>Some ingredients couldn't be found in your inventory:</p>
            <ul className="text-sm max-h-40 overflow-y-auto border rounded-md p-2 bg-slate-50">
              {ingredientsNotFound.map((item, index) => (
                <li key={index} className="py-1 text-amber-700">
                  {capitalizeWords(item)}
                </li>
              ))}
            </ul>
            <p className="text-sm text-gray-600">
              This can happen when ingredient names don't exactly match your inventory items.
            </p>
          </div>
        );
      }
      
      // Display success message showing what was used
      toast({
        title: "Recipe Marked as Used",
        description: (
          <div>
            <p>"{recipe.title}" has been added to your Past Recipes.</p>
            {deductionMessage}
          </div>
        ),
        duration: 7000
      });
      
      // If there were ingredients not found, show a separate warning toast
      if (ingredientsNotFound.length > 0 && notFoundMessage) {
        toast({
          title: "Some Ingredients Not Found",
          description: notFoundMessage,
          variant: "destructive",
          duration: 7000
        });
      }
      
    } catch (error) {
      console.error("Error marking recipe as used:", error);
      toast({
        title: "Error Saving Recipe",
        description: "There was a problem saving this recipe or updating your inventory. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsMarkingAsUsed(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {/* Show Dialog trigger only for internal use case, not when externally controlled */}
      {open === undefined && (
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            className="w-full bg-white hover:bg-gray-50 shadow-sm border text-gray-800"
          >
            View Full Recipe
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0 bg-white">
        <DialogHeader className="p-0">
          <div className="relative w-full h-48 sm:h-64 overflow-hidden">
            <img 
              src={recipe.image} 
              alt={recipe.title}
              className="w-full h-full object-cover" 
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent flex items-end">
              <div className="p-6 text-white">
                <DialogTitle className="text-2xl font-bold mb-1">
                  {recipe.title}
                </DialogTitle>
                <DialogDescription className="text-white/90 text-sm">
                  {recipe.description}
                </DialogDescription>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="icon"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite();
              }}
              className="absolute top-4 right-4 rounded-full bg-black/20 text-white hover:bg-black/40 backdrop-blur-sm"
            >
              <Heart className={`h-5 w-5 ${isFavorite ? 'fill-red-500 text-red-500' : ''}`} />
            </Button>
          </div>
        </DialogHeader>
        
        <ScrollArea className="p-6 max-h-[calc(90vh-16rem)]">
          {/* Recipe metrics */}
          <div className="flex justify-between mb-6">
            <div className="flex items-center gap-1.5 text-sm">
              <Clock className="h-4 w-4 text-gray-500" />
              <span>{recipe.cookTime}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <Flame className="h-4 w-4 text-rose-500" />
              <span>{recipe.calories} calories</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm">
              <ChefHat className="h-4 w-4 text-gray-500" />
              <span>Easy</span>
            </div>
          </div>
          
          {/* Nutritional Information */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold mb-3">Nutritional Information</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <div className="text-lg font-semibold">{nutrition.protein}g</div>
                <div className="text-xs text-gray-500">Protein</div>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <div className="text-lg font-semibold">{nutrition.fat}g</div>
                <div className="text-xs text-gray-500">Fat</div>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <div className="text-lg font-semibold">{nutrition.carbs}g</div>
                <div className="text-xs text-gray-500">Carbs</div>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <div className="text-lg font-semibold">{nutrition.fiber}g</div>
                <div className="text-xs text-gray-500">Fiber</div>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <div className="text-lg font-semibold">{nutrition.sugar}g</div>
                <div className="text-xs text-gray-500">Sugar</div>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg text-center">
                <div className="text-lg font-semibold">{nutrition.sodium}mg</div>
                <div className="text-xs text-gray-500">Sodium</div>
              </div>
            </div>
          </div>
          
          {/* Ingredients */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold mb-3">Ingredients</h3>
            <div className="space-y-2">
              {recipe.ingredients.map((ingredient, i) => {
                // Check if this is a focused ingredient
                const isFocusedIngredient = focusIngredient && 
                  focusIngredient.split(',').some(focusItem => 
                    ingredient.toLowerCase().includes(focusItem.trim().toLowerCase())
                  );
                
                // Check if this is a standard inventory item  
                const isInventoryItem = recipe.usedInventoryItems.some(item => 
                  ingredient.toLowerCase().includes(item.toLowerCase())
                );
                
                return (
                  <div 
                    key={i}
                    className={`p-3 rounded-lg flex items-center ${
                      isFocusedIngredient
                        ? 'bg-teal-100 text-teal-800 border border-teal-200' 
                        : 'bg-gray-50'
                    }`}
                  >
                    <Check className="h-4 w-4 mr-2 flex-shrink-0 text-teal-500" />
                    <span>{ingredient}</span>
                    {isFocusedIngredient && (
                      <Badge variant="outline" className="ml-auto text-[10px] bg-teal-50">
                        Featured
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          
          {/* Preparation Steps */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold mb-3">Preparation</h3>
            <ol className="space-y-4 ml-5">
              {steps.map((step, index) => (
                <li key={index} className="list-decimal">
                  <div className="font-medium mb-1">Step {index + 1}</div>
                  <p className="text-gray-600">{step}</p>
                </li>
              ))}
            </ol>
          </div>
          
          {/* Video Tutorial */}
          {recipe.youtubeVideoId && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold">Video Tutorial</h3>
                <a 
                  href={`https://www.youtube.com/watch?v=${recipe.youtubeVideoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1"
                >
                  Watch on YouTube
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="aspect-video bg-gray-100 rounded-lg overflow-hidden">
                <iframe
                  src={`https://www.youtube.com/embed/${recipe.youtubeVideoId}`}
                  title={`${recipe.title} Video Tutorial`}
                  className="w-full h-full"
                  allowFullScreen
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                ></iframe>
              </div>
            </div>
          )}
        </ScrollArea>
        
        <DialogFooter className="bg-gray-50 p-4">
          <div className="flex flex-col gap-2 w-full">
            {/* Mark as Used button - First row */}
            <Button 
              variant="outline" 
              className="w-full flex justify-center items-center gap-1 border-purple-200 text-purple-700 hover:bg-purple-50"
              onClick={markAsUsed}
              disabled={isMarkingAsUsed}
            >
              <Bookmark className="h-4 w-4" />
              {isMarkingAsUsed ? "Saving..." : "Mark Recipe as Used"}
            </Button>
            
            {/* Close and Start Cooking buttons - Second row */}
            <div className="flex gap-2 w-full">
              <Button variant="outline" className="flex-1" onClick={() => setIsOpen(false)}>
                Close
              </Button>
              <Button 
                className="flex-1 bg-teal-600 hover:bg-teal-700"
                onClick={() => {
                  // Close the modal
                  setIsOpen(false);
                  
                  // Create URL parameters with recipe information
                  const params = new URLSearchParams();
                  params.append('recipeId', recipe.id);
                  params.append('title', recipe.title);
                  params.append('image', recipe.image);
                  params.append('description', recipe.description);
                  
                  // Add YouTube video ID if available
                  if (recipe.youtubeVideoId) {
                    params.append('videoId', recipe.youtubeVideoId);
                  }
                  
                  // Add recipe steps if available
                  if (recipe.steps && recipe.steps.length > 0) {
                    params.append('steps', encodeURIComponent(JSON.stringify(recipe.steps)));
                  }
                  
                  // Navigate to the cooking instructions page
                  navigate(`/cooking-instructions?${params.toString()}`);
                }}
              >
                Start Cooking <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}