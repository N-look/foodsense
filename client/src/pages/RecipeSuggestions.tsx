import React, { useState, useEffect } from 'react';
import { useLocation, useRoute } from 'wouter';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ArrowLeft, Clock, Heart } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useInventory } from '@/hooks/useInventory';
import { useToast } from '@/hooks/use-toast';
import Navigation from '@/components/Navigation';
import { capitalizeWords } from '@/lib/utils';
import Anthropic from '@anthropic-ai/sdk';

interface SuggestedRecipe {
  id: string;
  title: string;
  description: string;
  ingredients: string[];
  usedInventoryItems: string[];
  cookTime: string;
  calories: number;
  image: string;
  isFavorite: boolean;
  youtubeVideoId?: string;
  steps?: string[];
}

export default function RecipeSuggestions() {
  const [, navigate] = useLocation();
  const inventory = useInventory();
  const inventoryItems = inventory.inventoryItems || [];
  const isLoading = inventory.isLoading;
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestedRecipes, setSuggestedRecipes] = useState<SuggestedRecipe[]>([]);
  const { toast } = useToast();

  // Filter inventory items based on search term
  const filteredInventoryItems = Array.isArray(inventoryItems) 
    ? inventoryItems.filter((item: any) => 
        item.name && item.name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    : [];

  // Toggle selection of an inventory item
  const toggleItemSelection = (itemName: string) => {
    setSelectedItems(prev => 
      prev.includes(itemName) 
        ? prev.filter(name => name !== itemName)
        : [...prev, itemName]
    );
  };

  // State for focus ingredients
  const [focusIngredient, setFocusIngredient] = useState<string | null>(null);

  // Generate recipe suggestions based on selected items
  const generateRecipeSuggestions = async () => {
    if (selectedItems.length === 0) {
      toast({
        title: "No items selected",
        description: "Please select at least one item from your inventory.",
        variant: "destructive"
      });
      return;
    }

    setIsGenerating(true);
    
    try {
      // Prepare the request body with selected ingredients and focus ingredient if any
      const requestBody: any = { 
        ingredients: selectedItems
      };
      
      // Add focus ingredient if set
      if (focusIngredient) {
        requestBody.focusIngredient = focusIngredient;
      }
      
      const response = await fetch('/api/recipe-suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        throw new Error('Failed to generate recipe suggestions');
      }

      const result = await response.json();
      setSuggestedRecipes(result);
      
      // If we have a focus ingredient, show a confirmation toast
      if (focusIngredient) {
        toast({
          title: "Recipes generated",
          description: `We've prioritized recipes that feature ${focusIngredient}.`,
          variant: "default"
        });
      }
    } catch (error) {
      console.error('Error generating recipes:', error);
      
      toast({
        title: "Error generating recipes",
        description: "Couldn't generate recipes. Please try again or select different ingredients.",
        variant: "destructive"
      });
    } finally {
      setIsGenerating(false);
    }
  };
  
  // Set an ingredient as the focus ingredient
  const setAsFocusIngredient = (itemName: string) => {
    // If it's already the focus ingredient, unset it
    if (focusIngredient === itemName.toLowerCase()) {
      setFocusIngredient(null);
      toast({
        title: "Focus ingredient cleared",
        description: "All ingredients will now be treated equally in recipe generation.",
        variant: "default"
      });
    } else {
      setFocusIngredient(itemName.toLowerCase());
      
      // Make sure the item is also selected
      if (!selectedItems.includes(itemName.toLowerCase())) {
        toggleItemSelection(itemName.toLowerCase());
      }
      
      toast({
        title: "Focus ingredient set",
        description: `Recipes will now feature ${capitalizeWords(itemName)} as a main ingredient.`,
        variant: "default"
      });
    }
  };

  // Toggle favorite status of a recipe
  const toggleFavorite = (recipeId: string) => {
    setSuggestedRecipes(recipes => 
      recipes.map(recipe => 
        recipe.id === recipeId 
          ? { ...recipe, isFavorite: !recipe.isFavorite } 
          : recipe
      )
    );
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto pb-20 bg-gray-50">
        {/* Header */}
        <header className="px-5 pt-5 pb-3">
          <div className="flex items-center mb-4">
            <Button 
              variant="ghost" 
              size="icon" 
              className="mr-2 -ml-2" 
              onClick={() => navigate('/recipes')}
            >
              <ArrowLeft className="h-6 w-6" />
            </Button>
            <h1 className="text-xl font-bold">Recipe Suggestions</h1>
          </div>
          <p className="text-sm text-gray-500 font-medium mb-3">
            <span className="text-teal-600">✓</span> Recipes use <span className="underline">only</span> the ingredients you select
          </p>
          
          {/* Search */}
          <div className="relative mb-4">
            <Input
              type="text"
              placeholder="Search inventory items"
              className="pl-4 pr-4 py-2 bg-white rounded-xl border-none"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </header>

        {/* Selected items section */}
        <section className="px-5 mb-6">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-lg font-semibold">Selected Items ({selectedItems.length})</h2>
            <Button
              variant="ghost"
              size="sm"
              className="text-teal-500 hover:text-teal-600 p-0"
              onClick={() => setSelectedItems([])}
            >
              Clear All
            </Button>
          </div>
          
          {selectedItems.length > 0 ? (
            <div className="flex flex-wrap gap-2 mb-3">
              {selectedItems.map(item => (
                <div 
                  key={item}
                  className={`${focusIngredient === item 
                    ? 'bg-orange-100 text-orange-800 border border-orange-300' 
                    : 'bg-teal-100 text-teal-800'
                  } px-3 py-1 rounded-full text-sm flex items-center`}
                >
                  <span>{capitalizeWords(item)}</span>
                  {focusIngredient === item && (
                    <span className="ml-1 text-xs text-orange-700">(Featured)</span>
                  )}
                  <button 
                    className={`ml-2 ${focusIngredient === item 
                      ? 'text-orange-600 hover:text-orange-800' 
                      : 'text-teal-600 hover:text-teal-800'
                    }`}
                    onClick={() => toggleItemSelection(item)}
                  >
                    &times;
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-gray-500 text-sm mb-3">Select ingredients from your inventory</p>
          )}
          
          <Button
            className="w-full bg-teal-500 hover:bg-teal-600"
            onClick={generateRecipeSuggestions}
            disabled={selectedItems.length === 0 || isGenerating}
          >
            {isGenerating ? 'Generating Suggestions...' : 'Cook with Selected Ingredients Only'}
          </Button>
        </section>

        {/* Inventory items section */}
        <section className="px-5 mb-6">
          <h2 className="text-lg font-semibold mb-3">Your Inventory</h2>
          
          {isLoading ? (
            <div className="flex flex-col gap-2">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-12 bg-gray-200 animate-pulse rounded-lg"></div>
              ))}
            </div>
          ) : filteredInventoryItems.length === 0 ? (
            <div className="bg-white rounded-xl p-6 text-center">
              <p className="text-gray-500">No items found in your inventory</p>
              <Button 
                className="mt-4 bg-teal-500 hover:bg-teal-600"
                onClick={() => navigate('/camera')}
              >
                Scan Items Now
              </Button>
            </div>
          ) : (
            <div className="bg-white rounded-xl divide-y divide-gray-100">
              {filteredInventoryItems.map((item: any) => (
                <div 
                  key={item.id}
                  className="flex items-center p-3"
                >
                  <Checkbox 
                    id={`item-${item.id}`}
                    checked={selectedItems.includes(item.name.toLowerCase())}
                    onCheckedChange={() => toggleItemSelection(item.name.toLowerCase())}
                    className="mr-3"
                  />
                  <label 
                    htmlFor={`item-${item.id}`}
                    className="flex-1 cursor-pointer"
                  >
                    <div className="flex items-center">
                      <span>{capitalizeWords(item.name)}</span>
                      {focusIngredient === item.name.toLowerCase() && (
                        <span className="ml-2 bg-orange-100 text-orange-800 text-xs px-2 py-0.5 rounded-full">
                          Featured
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-gray-500">
                      Location: {item.location}
                    </div>
                  </label>
                  
                  {/* Feature this ingredient button */}
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`ml-2 p-1.5 h-8 rounded-full ${
                      focusIngredient === item.name.toLowerCase() 
                      ? 'bg-orange-100 text-orange-700 hover:bg-orange-200' 
                      : 'text-gray-400 hover:text-gray-700'
                    }`}
                    onClick={() => setAsFocusIngredient(item.name)}
                    title={focusIngredient === item.name.toLowerCase() 
                      ? "Remove as feature ingredient" 
                      : "Feature this ingredient"}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill={focusIngredient === item.name.toLowerCase() ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                    </svg>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Suggested recipes section */}
        {suggestedRecipes.length > 0 && (
          <section className="px-5 mb-6">
            <h2 className="text-lg font-semibold mb-3">Suggested Recipes</h2>
            
            {/* Inventory-only constraint banner */}
            <div className={`${focusIngredient ? 'bg-orange-50 border-orange-200' : 'bg-teal-50 border-teal-200'} border rounded-lg p-3 mb-4 flex items-start`}>
              <div className={`${focusIngredient ? 'bg-orange-500' : 'bg-teal-500'} text-white p-1 rounded-full mr-3 mt-0.5`}>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </div>
              <div>
                {focusIngredient ? (
                  <>
                    <h3 className="text-sm font-medium text-orange-800">Featuring: {capitalizeWords(focusIngredient)}</h3>
                    <p className="text-xs text-orange-700">These recipes highlight <span className="font-semibold">{capitalizeWords(focusIngredient)}</span> as a main ingredient while using only your selected items.</p>
                  </>
                ) : (
                  <>
                    <h3 className="text-sm font-medium text-teal-800">Custom-Selected Ingredients Only</h3>
                    <p className="text-xs text-teal-700">These recipes use <span className="font-semibold">only</span> the ingredients you specifically selected.</p>
                  </>
                )}
              </div>
            </div>
            
            <div className="grid gap-4">
              {suggestedRecipes.map(recipe => (
                <div key={recipe.id} className="bg-white rounded-xl overflow-hidden shadow-sm">
                  <div className="aspect-video bg-gray-200 relative">
                    <img 
                      src={recipe.image} 
                      alt={recipe.title} 
                      className="w-full h-full object-cover"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className={`absolute top-2 right-2 bg-white/80 backdrop-blur-sm rounded-full h-8 w-8 p-1.5 ${
                        recipe.isFavorite ? 'text-red-500' : 'text-gray-500'
                      }`}
                      onClick={() => toggleFavorite(recipe.id)}
                    >
                      <Heart className="h-full w-full" fill={recipe.isFavorite ? "currentColor" : "none"} />
                    </Button>
                  </div>
                  <div className="p-4">
                    <h3 className="font-medium text-base mb-1">{recipe.title}</h3>
                    <p className="text-sm text-gray-600 mb-3">{recipe.description}</p>
                    
                    <div className="flex justify-between items-center text-xs text-gray-500 mb-3">
                      <div>{recipe.calories} Kcal</div>
                      <div className="flex items-center">
                        <Clock className="w-3.5 h-3.5 mr-1" />
                        <span>{recipe.cookTime}</span>
                      </div>
                    </div>
                    
                    <div className="mb-3">
                      <h4 className="text-sm font-medium mb-1">Ingredients:</h4>
                      <div className="flex flex-wrap gap-1">
                        {recipe.ingredients.map((ingredient, i) => (
                          <span 
                            key={i} 
                            className={`text-xs px-2 py-1 rounded-full ${
                              recipe.usedInventoryItems.includes(ingredient.toLowerCase())
                                ? 'bg-teal-100 text-teal-800' 
                                : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {capitalizeWords(ingredient)}
                          </span>
                        ))}
                      </div>
                    </div>
                    
                    <Button
                      className="w-full bg-teal-500 hover:bg-teal-600"
                      onClick={() => navigate(`/cooking-instructions`, { 
                        state: { 
                          recipe: {
                            id: recipe.id,
                            title: recipe.title,
                            image: recipe.image,
                            description: recipe.description,
                            youtubeVideoId: recipe.youtubeVideoId,
                            steps: recipe.steps || [],
                            ingredients: recipe.ingredients
                          }
                        }
                      })}
                    >
                      View Full Recipe
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <Navigation activePage="recipes" />
    </>
  );
}