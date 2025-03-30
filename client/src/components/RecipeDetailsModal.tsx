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
import { Heart, Clock, Flame, Share2, ChefHat, ArrowRight, Check } from "lucide-react";
import { capitalizeWords } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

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
    // Meal type information
    mealType?: string;
  };
  focusIngredient?: string | null;
  mealType?: string | null;
  // Control for external open/close (optional)
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export default function RecipeDetailsModal({ 
  recipe, 
  focusIngredient,
  mealType,
  open,
  onOpenChange
}: RecipeDetailsModalProps) {
  // Use external state if provided, otherwise use internal state
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open !== undefined ? open : internalOpen;
  const setIsOpen = onOpenChange || setInternalOpen;
  
  const [isFavorite, setIsFavorite] = useState(recipe.isFavorite);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  
  // Extract nutrition info with defaults
  const nutrition = recipe.nutrition || {
    protein: Math.round(recipe.calories * 0.2 / 4),  // Estimate: 20% of calories from protein
    fat: Math.round(recipe.calories * 0.3 / 9),      // Estimate: 30% of calories from fat
    carbs: Math.round(recipe.calories * 0.5 / 4),    // Estimate: 50% of calories from carbs
    fiber: Math.round(recipe.calories * 0.05 / 2),   // Rough estimate for fiber
    sugar: Math.round(recipe.calories * 0.1 / 4),    // Rough estimate for sugar
    sodium: Math.round(recipe.calories * 0.5)        // Rough estimate for sodium (mg)
  };

  // Generate placeholder steps if none provided
  const steps = recipe.steps || [
    `Prepare all ingredients for ${recipe.title}.`,
    "Combine main ingredients in a large bowl.",
    "Cook according to preference, ensuring proper temperatures.",
    "Plate and serve with garnish if desired."
  ];

  // Handle favorite toggling
  const toggleFavorite = () => {
    setIsFavorite(!isFavorite);
    // Here we'd typically update the server data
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
                <div className="flex items-center gap-2 mb-1">
                  {/* Meal type badge */}
                  {(recipe.mealType || mealType) && (
                    <Badge className="bg-amber-500 hover:bg-amber-500 text-white border-none">
                      {capitalizeWords(recipe.mealType || mealType || '')}
                    </Badge>
                  )}
                </div>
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
              <h3 className="text-lg font-semibold mb-3">Video Tutorial</h3>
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
            {/* Made Recipe button - uses ingredients and marks recipe as used */}
            <Button 
              className="w-full bg-purple-600 hover:bg-purple-700"
              onClick={() => {
                // Deduct ingredients from inventory
                fetch('/api/mark-recipe-used', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    recipeId: recipe.id,
                    ingredients: recipe.ingredients,
                    usedInventoryItems: recipe.usedInventoryItems
                  }),
                })
                .then(response => {
                  if (response.ok) {
                    // Get existing past recipes from localStorage or create empty array
                    const existingPastRecipes = JSON.parse(localStorage.getItem('pastRecipes') || '[]');
                    
                    // Create recipe object to save
                    const recipeToSave = {
                      id: recipe.id,
                      title: recipe.title,
                      chef: "Made by You",
                      chefImage: "https://randomuser.me/api/portraits/lego/1.jpg",
                      duration: recipe.cookTime,
                      image: recipe.image,
                      calories: recipe.calories,
                      cookTime: recipe.cookTime,
                      madeDate: new Date().toISOString(),
                      mealType: recipe.mealType || null
                    };
                    
                    // Add to the beginning of the array (newest first)
                    existingPastRecipes.unshift(recipeToSave);
                    
                    // Store back in localStorage
                    localStorage.setItem('pastRecipes', JSON.stringify(existingPastRecipes));
                    
                    // Show success message
                    toast({
                      title: "Recipe saved!",
                      description: "Ingredients have been deducted and recipe saved to Past Recipes.",
                      duration: 3000,
                    });
                    
                    // Close the modal
                    setIsOpen(false);
                    
                    // Navigate back to home
                    navigate("/");
                  } else {
                    // Show error message
                    toast({
                      title: "Error",
                      description: "Failed to update inventory. Please try again.",
                      variant: "destructive",
                    });
                  }
                })
                .catch(error => {
                  console.error('Error marking recipe as used:', error);
                  toast({
                    title: "Error",
                    description: "An error occurred. Please try again.",
                    variant: "destructive",
                  });
                });
              }}
            >
              I Made This Recipe
            </Button>
            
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
                  
                  // Add meal type if available (from recipe or from props)
                  if (recipe.mealType || mealType) {
                    params.append('mealType', recipe.mealType || mealType || '');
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