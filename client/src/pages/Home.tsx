import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Heart, Clock, ChevronRight, ShoppingCart, ChefHat, LogOut } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

import InventoryItem from "@/components/InventoryItem";
import Navigation from "@/components/Navigation";
import RecipeDetailsModal from "@/components/RecipeDetailsModal";
import { Button } from "@/components/ui/button";
import { capitalizeWords } from "@/lib/utils";
import { useInventory } from "@/hooks/useInventory";
import { useAuth } from "@/hooks/use-auth";

interface Recipe {
  id: number;
  title: string;
  chef?: string;
  chefImage?: string;
  duration?: string;
  image?: string;
  calories?: number;
  cookTime?: string;
  description?: string;
  recipeId?: string;
}

interface PastRecipe {
  id: number;
  recipeId: string;
  title: string;
  description: string;
  image: string;
  cookTime: string;
  calories: number;
  ingredients: string[];
  steps: string[];
  youtubeVideoId: string | null;
  addedDate: string;
}

interface HomeProps {
  onStartNewSession?: () => void;
}

export default function Home({ onStartNewSession }: HomeProps) {
  const [, navigate] = useLocation();
  const [filterLocation, setFilterLocation] = useState<string | null>(null);
  const [showInventoryDialog, setShowInventoryDialog] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<any | null>(null);
  const { toast } = useToast();
  const { user, logoutMutation } = useAuth();
  
  // Time of day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  };

  // We'll dynamically generate recipe suggestions based on inventory

  // Fetch past recipes from API
  const { data: pastRecipesData, isLoading: isPastRecipesLoading } = useQuery({
    queryKey: ['/api/past-recipes'],
    queryFn: async () => {
      const response = await fetch('/api/past-recipes');
      if (!response.ok) {
        throw new Error('Failed to fetch past recipes');
      }
      return response.json();
    }
  });
  
  // Convert PastRecipe[] to Recipe[] format for display
  const pastRecipes: Recipe[] = (pastRecipesData || []).map((recipe: PastRecipe) => ({
    id: recipe.id,
    title: recipe.title,
    image: recipe.image,
    calories: recipe.calories,
    cookTime: recipe.cookTime,
    description: recipe.description,
    recipeId: recipe.recipeId
  }));

  // Get inventory hooks
  const { 
    updateInventoryItem,
    deleteInventoryItem,
    inventoryItems: allInventoryItems,
    isLoading: isLoadingAll,
    getItemsByLocation,
    getLoadingStateByLocation
  } = useInventory();
  
  // Use the helper functions to get the appropriate items and loading state
  const inventoryItems = filterLocation 
    ? getItemsByLocation(filterLocation)
    : allInventoryItems;
    
  const isLoading = filterLocation
    ? getLoadingStateByLocation(filterLocation)
    : isLoadingAll;

  // Handle filter change
  const handleFilterChange = (location: string | null) => {
    setFilterLocation(location);
    setShowInventoryDialog(true);
  };

  // Handle delete item
  const handleDeleteItem = async (id: number) => {
    try {
      await deleteInventoryItem.mutateAsync(id);
      
      toast({
        title: "Item removed",
        description: "The item has been removed from your inventory",
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to remove item from inventory",
        variant: "destructive",
      });
    }
  };
  
  // Handle edit item
  const handleEditItem = async (id: number, updates: { quantity?: string, unit?: string }) => {
    try {
      await updateInventoryItem.mutateAsync({ id, data: updates });
      
      toast({
        title: "Item updated",
        description: "The item has been updated in your inventory",
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update item",
        variant: "destructive",
      });
    }
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto pb-20 bg-gray-50">
        {/* Header section */}
        <header className="px-5 pt-5 pb-3">
          <div className="flex items-center text-gray-400 mb-1.5">
            <span className="mr-2">☀️</span>
            <span>{getGreeting()}</span>
            <div className="ml-auto flex items-center gap-3">
              <button
                onClick={() => logoutMutation.mutate()}
                className="flex items-center text-gray-500 hover:text-primary transition-colors"
                title="Logout"
              >
                <LogOut className="h-5 w-5" />
              </button>
              <ShoppingCart className="h-6 w-6" />
            </div>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">
            {user ? user.name : 'Welcome'}
          </h1>
        </header>

        {/* Explore Recipes section */}
        <section className="px-5 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-xl font-semibold text-gray-900">Explore Recipes</h2>
            <Button 
              variant="link" 
              className="text-teal-500 font-medium text-sm px-0 hover:no-underline"
              onClick={() => navigate('/recipes')}
            >
              See All
            </Button>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
            {!isPastRecipesLoading && inventoryItems.length > 0 ? (
              <>
                <div 
                  className="flex-shrink-0 w-64 h-36 rounded-xl relative overflow-hidden shadow-md"
                  onClick={() => navigate('/recipe-prompt')}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="absolute inset-0 bg-gradient-to-tr from-amber-600/80 to-amber-400/80 z-10"></div>
                  <img 
                    src="https://images.unsplash.com/photo-1620167792722-ae2b380105c5?q=80&w=1470&auto=format&fit=crop" 
                    alt="Breakfast" 
                    className="w-full h-full object-cover absolute inset-0"
                  />
                  <div className="absolute bottom-0 left-0 right-0 p-3 text-white z-20">
                    <h3 className="font-medium text-sm leading-tight mb-2">Breakfast Ideas</h3>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-6 h-6 rounded-full bg-white/20 overflow-hidden mr-1.5 flex items-center justify-center">
                          <ChefHat className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-xs">Based on your ingredients</span>
                      </div>
                      <div className="flex items-center text-xs">
                        <Clock className="w-3.5 h-3.5 mr-1" />
                        <span>15-30 Min</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div 
                  className="flex-shrink-0 w-64 h-36 rounded-xl relative overflow-hidden shadow-md"
                  onClick={() => navigate('/recipe-prompt')}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="absolute inset-0 bg-gradient-to-tr from-teal-600/80 to-teal-400/80 z-10"></div>
                  <img 
                    src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c?q=80&w=1480&auto=format&fit=crop" 
                    alt="Healthy meal" 
                    className="w-full h-full object-cover absolute inset-0"
                  />
                  <div className="absolute bottom-0 left-0 right-0 p-3 text-white z-20">
                    <h3 className="font-medium text-sm leading-tight mb-2">Quick & Healthy Meals</h3>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-6 h-6 rounded-full bg-white/20 overflow-hidden mr-1.5 flex items-center justify-center">
                          <ChefHat className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-xs">From your fridge</span>
                      </div>
                      <div className="flex items-center text-xs">
                        <Clock className="w-3.5 h-3.5 mr-1" />
                        <span>20 Min</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div 
                  className="flex-shrink-0 w-64 h-36 rounded-xl relative overflow-hidden shadow-md"
                  onClick={() => navigate('/recipe-prompt')}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="absolute inset-0 bg-gradient-to-tr from-blue-600/80 to-blue-400/80 z-10"></div>
                  <img 
                    src="https://images.unsplash.com/photo-1565958011703-44f9829ba187?q=80&w=1465&auto=format&fit=crop" 
                    alt="Dinner" 
                    className="w-full h-full object-cover absolute inset-0"
                  />
                  <div className="absolute bottom-0 left-0 right-0 p-3 text-white z-20">
                    <h3 className="font-medium text-sm leading-tight mb-2">Dinner Favorites</h3>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-6 h-6 rounded-full bg-white/20 overflow-hidden mr-1.5 flex items-center justify-center">
                          <ChefHat className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-xs">From your inventory</span>
                      </div>
                      <div className="flex items-center text-xs">
                        <Clock className="w-3.5 h-3.5 mr-1" />
                        <span>25 Min</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div 
                  className="flex-shrink-0 w-64 h-36 rounded-xl relative overflow-hidden shadow-md"
                  onClick={() => navigate('/recipe-prompt')}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="absolute inset-0 bg-gradient-to-tr from-purple-600/80 to-purple-400/80 z-10"></div>
                  <img 
                    src="https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?q=80&w=1374&auto=format&fit=crop" 
                    alt="Desserts" 
                    className="w-full h-full object-cover absolute inset-0"
                  />
                  <div className="absolute bottom-0 left-0 right-0 p-3 text-white z-20">
                    <h3 className="font-medium text-sm leading-tight mb-2">Simple Desserts</h3>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center">
                        <div className="w-6 h-6 rounded-full bg-white/20 overflow-hidden mr-1.5 flex items-center justify-center">
                          <ChefHat className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-xs">From your pantry</span>
                      </div>
                      <div className="flex items-center text-xs">
                        <Clock className="w-3.5 h-3.5 mr-1" />
                        <span>25 Min</span>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex-shrink-0 w-64 h-36 bg-gray-200 rounded-xl animate-pulse"></div>
                ))}
              </>
            )}
          </div>
        </section>

        {/* Category section */}
        <section className="px-5 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-xl font-semibold text-gray-900">Category</h2>
            <Button 
              variant="link" 
              className="text-teal-500 font-medium text-sm px-0 hover:no-underline"
            >
              See All
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div 
              className="flex flex-col items-center p-4 bg-white rounded-xl shadow-sm"
              onClick={() => handleFilterChange(null)}
              style={{ cursor: 'pointer' }}
            >
              <div className="h-14 w-14 rounded-full bg-teal-100 flex items-center justify-center mb-2">
                <ShoppingCart className="h-6 w-6 text-teal-500" />
              </div>
              <span className="text-sm font-medium">All Items</span>
            </div>
            <div 
              className="flex flex-col items-center p-4 bg-white rounded-xl shadow-sm"
              onClick={() => handleFilterChange("Fridge")}
              style={{ cursor: 'pointer' }}
            >
              <div className="h-14 w-14 rounded-full bg-blue-100 flex items-center justify-center mb-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-blue-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="2" width="16" height="20" rx="2" />
                  <line x1="4" y1="10" x2="20" y2="10" />
                </svg>
              </div>
              <span className="text-sm font-medium">Fridge</span>
            </div>
            <div 
              className="flex flex-col items-center p-4 bg-white rounded-xl shadow-sm"
              onClick={() => handleFilterChange("Cabinet")}
              style={{ cursor: 'pointer' }}
            >
              <div className="h-14 w-14 rounded-full bg-amber-100 flex items-center justify-center mb-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-amber-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <line x1="3" y1="9" x2="21" y2="9" />
                  <line x1="3" y1="15" x2="21" y2="15" />
                  <line x1="9" y1="9" x2="9" y2="21" />
                  <line x1="15" y1="9" x2="15" y2="21" />
                </svg>
              </div>
              <span className="text-sm font-medium">Cabinet</span>
            </div>
          </div>
        </section>
        
        {/* Inventory Items section */}
        <section className="px-5 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-xl font-semibold text-gray-900">My Inventory</h2>
            <Button 
              variant="link" 
              className="text-teal-500 font-medium text-sm px-0 hover:no-underline"
              onClick={() => setShowInventoryDialog(true)}
            >
              See All
            </Button>
          </div>
          
          {isLoading ? (
            // Loading state
            <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex-shrink-0 w-36 h-32 bg-gray-200 rounded-xl animate-pulse"></div>
              ))}
            </div>
          ) : inventoryItems.length === 0 ? (
            // Empty state
            <div className="bg-white rounded-xl p-6 text-center shadow-sm">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="h-8 w-8 text-gray-400" />
              </div>
              <p className="text-gray-500 mb-4">Your inventory is empty</p>
              <Button 
                className="bg-teal-500 hover:bg-teal-600"
                onClick={() => navigate('/camera')}
              >
                Add Items Now
              </Button>
            </div>
          ) : (
            // Inventory items horizontal scroll
            <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1">
              {inventoryItems.slice(0, 10).map((item: any) => (
                <div 
                  key={item.id}
                  className="flex-shrink-0 w-36 bg-white rounded-xl overflow-hidden shadow-sm"
                  onClick={() => {
                    setShowInventoryDialog(true);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="aspect-square bg-gray-100 relative flex items-center justify-center">
                    {item.imageUrl ? (
                      <img 
                        src={item.imageUrl} 
                        alt={item.name} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-teal-100 flex items-center justify-center">
                        <ShoppingCart className="h-6 w-6 text-teal-500" />
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <h3 className="font-medium text-sm mb-1 truncate">{capitalizeWords(item.name)}</h3>
                    <div className="flex text-xs text-gray-500">
                      <span>{item.quantity || 1} {item.unit || 'item'}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Cook with My Ingredients section */}
        <section className="px-5 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-xl font-semibold text-gray-900">Cook with My Ingredients</h2>
            <Button 
              variant="link" 
              className="text-teal-500 font-medium text-sm px-0 hover:no-underline"
              onClick={() => navigate('/recipe-prompt')}
            >
              See All
            </Button>
          </div>
          
          <div className="bg-gradient-to-r from-teal-500 to-teal-600 rounded-xl p-5 shadow-sm overflow-hidden relative">
            <div className="absolute top-0 right-0 w-32 h-32 bg-teal-400 rounded-full -translate-y-1/2 translate-x-1/2 opacity-30" />
            <div className="flex items-start">
              <div className="mr-4 bg-white/20 backdrop-blur-sm rounded-full p-3">
                <ChefHat className="h-6 w-6 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-white font-semibold text-lg mb-1">Smart Recipe Generator</h3>
                <p className="text-white/90 text-sm mb-3">
                  Get recipes made with <span className="font-bold underline">any</span> ingredients in your inventory.
                </p>
                <Button 
                  className="bg-white text-teal-600 hover:bg-white/90"
                  onClick={() => navigate('/recipe-prompt')}
                >
                  Generate Recipes
                </Button>
              </div>
            </div>
          </div>
        </section>

        {/* Past Recipes section */}
        <section className="px-5 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-xl font-semibold text-gray-900">Past Recipes</h2>
            <Button 
              variant="link" 
              className="text-teal-500 font-medium text-sm px-0 hover:no-underline"
              onClick={() => navigate('/past-recipes')}
            >
              See All
            </Button>
          </div>
          
          {isPastRecipesLoading ? (
            // Loading state
            <div className="grid grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <div key={i} className="bg-white rounded-xl overflow-hidden shadow-sm animate-pulse">
                  <div className="aspect-square bg-gray-200"></div>
                  <div className="p-3">
                    <div className="h-4 bg-gray-200 rounded mb-2"></div>
                    <div className="flex justify-between">
                      <div className="h-3 bg-gray-200 rounded w-16"></div>
                      <div className="h-3 bg-gray-200 rounded w-12"></div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : pastRecipes.length === 0 ? (
            // Empty state
            <div className="bg-white rounded-xl p-6 text-center shadow-sm">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-4">
                <ChefHat className="h-8 w-8 text-gray-400" />
              </div>
              <p className="text-gray-500 mb-4">You haven't saved any recipes yet</p>
              <Button 
                className="bg-teal-500 hover:bg-teal-600"
                onClick={() => navigate('/auto-recipes')}
              >
                Discover Recipes
              </Button>
            </div>
          ) : (
            // Recipes grid
            <div className="grid grid-cols-2 gap-4">
              {pastRecipes.map((recipe) => (
                <div 
                  key={recipe.id} 
                  className="bg-white rounded-xl overflow-hidden shadow-sm"
                  onClick={() => {
                    // Get full recipe details from pastRecipesData
                    const fullRecipe = pastRecipesData.find((r: PastRecipe) => r.id === recipe.id);
                    if (fullRecipe) {
                      setSelectedRecipe({
                        id: fullRecipe.recipeId,
                        title: fullRecipe.title,
                        description: fullRecipe.description,
                        ingredients: fullRecipe.ingredients,
                        usedInventoryItems: fullRecipe.ingredients,
                        cookTime: fullRecipe.cookTime,
                        calories: fullRecipe.calories,
                        image: fullRecipe.image,
                        isFavorite: false,
                        steps: fullRecipe.steps,
                        youtubeVideoId: fullRecipe.youtubeVideoId || undefined
                      });
                    }
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="aspect-square bg-gray-200 relative">
                    {recipe.image && (
                      <img 
                        src={recipe.image} 
                        alt={recipe.title} 
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute top-2 right-2 bg-white/80 backdrop-blur-sm rounded-full p-1.5">
                      <Heart className="h-4 w-4 text-gray-500" />
                    </div>
                  </div>
                  <div className="p-3">
                    <h3 className="font-medium text-sm line-clamp-2 mb-2">{recipe.title}</h3>
                    <div className="flex justify-between items-center text-xs text-gray-500">
                      {recipe.calories && (
                        <div className="flex items-center">
                          <span>{recipe.calories} Kcal</span>
                        </div>
                      )}
                      {recipe.cookTime && (
                        <div className="flex items-center">
                          <Clock className="w-3.5 h-3.5 mr-1" />
                          <span>{recipe.cookTime}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Primary Action Button */}
      <div className="fixed bottom-24 right-5 z-20">
        <Button
          className="rounded-full h-14 w-14 bg-teal-500 hover:bg-teal-600 shadow-lg flex items-center justify-center"
          onClick={() => {
            if (onStartNewSession) {
              onStartNewSession();
            }
            navigate('/camera');
          }}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
            <circle cx="12" cy="13" r="4"></circle>
          </svg>
        </Button>
      </div>

      {/* Inventory Dialog */}
      <Dialog open={showInventoryDialog} onOpenChange={setShowInventoryDialog}>
        <DialogContent className="max-w-md" aria-labelledby="dialog-title">
          <div className="text-xl font-semibold mb-4" id="dialog-title">
            {filterLocation ? `${filterLocation} Items` : 'All Items'}
          </div>
          
          {isLoading ? (
            <div className="flex flex-col gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 bg-gray-200 animate-pulse rounded-lg"></div>
              ))}
            </div>
          ) : inventoryItems.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4">No items found</p>
              <Button 
                onClick={() => {
                  if (onStartNewSession) {
                    onStartNewSession();
                  }
                  navigate('/camera');
                  setShowInventoryDialog(false);
                }}
              >
                Scan Items Now
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 max-h-96 overflow-y-auto">
              {inventoryItems.map((item: any) => (
                <InventoryItem 
                  key={item.id}
                  item={item}
                  onDelete={() => handleDeleteItem(item.id)}
                  onEdit={(id, updates) => handleEditItem(id, updates)}
                />
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Navigation activePage="home" />
      
      {/* Recipe Details Modal */}
      {selectedRecipe && (
        <RecipeDetailsModal 
          recipe={selectedRecipe}
          open={!!selectedRecipe}
          onOpenChange={(open) => {
            if (!open) setSelectedRecipe(null);
          }}
        />
      )}
    </>
  );
}
