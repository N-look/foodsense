import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Heart, Clock, ChefHat, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Navigation from "@/components/Navigation";
import RecipeDetailsModal from "@/components/RecipeDetailsModal";

export default function PastRecipes() {
  const [, navigate] = useLocation();
  const [selectedRecipe, setSelectedRecipe] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Fetch past recipes from API
  const { data: pastRecipes = [], isLoading } = useQuery({
    queryKey: ['/api/past-recipes'],
    queryFn: async () => {
      const response = await fetch('/api/past-recipes');
      if (!response.ok) {
        throw new Error('Failed to fetch past recipes');
      }
      return response.json();
    }
  });
  
  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  };
  
  return (
    <div className="min-h-screen flex flex-col bg-gray-100 pb-24">
      {/* Header */}
      <div className="bg-white shadow-sm py-4 px-5 flex items-center">
        <Button 
          variant="ghost" 
          size="icon" 
          className="mr-2"
          onClick={() => navigate('/')}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-xl font-semibold">Past Recipes</h1>
      </div>
      
      {/* Content */}
      <div className="flex-1 px-5 py-6">
        {isLoading ? (
          // Loading state
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-xl overflow-hidden shadow-sm animate-pulse">
                <div className="aspect-video bg-gray-200"></div>
                <div className="p-4">
                  <div className="h-5 bg-gray-200 rounded mb-2"></div>
                  <div className="h-4 bg-gray-200 rounded w-3/4 mb-3"></div>
                  <div className="flex justify-between">
                    <div className="h-4 bg-gray-200 rounded w-20"></div>
                    <div className="h-4 bg-gray-200 rounded w-16"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : pastRecipes.length === 0 ? (
          // Empty state
          <div className="bg-white rounded-xl p-8 text-center shadow-sm">
            <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mx-auto mb-5">
              <ChefHat className="h-10 w-10 text-gray-400" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Past Recipes</h2>
            <p className="text-gray-500 mb-6">You haven't saved any recipes yet</p>
            <Button 
              className="bg-teal-500 hover:bg-teal-600"
              onClick={() => navigate('/auto-recipes')}
            >
              Discover Recipes
            </Button>
          </div>
        ) : (
          // Recipe grid
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
            {pastRecipes.map((recipe: any) => (
              <div 
                key={recipe.id} 
                className="bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                onClick={(e) => {
                  // Prevent any default navigation
                  e.preventDefault();
                  e.stopPropagation();
                  
                  // Set up recipe data for the modal
                  setSelectedRecipe({
                    id: recipe.recipeId,
                    title: recipe.title,
                    description: recipe.description,
                    image: recipe.image,
                    cookTime: recipe.cookTime,
                    calories: recipe.calories,
                    ingredients: recipe.ingredients,
                    steps: recipe.steps,
                    youtubeVideoId: recipe.youtubeVideoId,
                    isFavorite: false,
                    nutrition: {
                      protein: 22,
                      fat: 14,
                      carbs: 30,
                      fiber: 5,
                      sugar: 10,
                      sodium: 400
                    },
                    usedInventoryItems: recipe.ingredients || []
                  });
                  
                  // Open the modal
                  setIsModalOpen(true);
                }}
                style={{ cursor: 'pointer' }}
              >
                <div className="aspect-video bg-gray-200 relative">
                  {recipe.image && (
                    <img 
                      src={recipe.image} 
                      alt={recipe.title} 
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="p-4">
                  <h3 className="font-semibold text-lg mb-1 line-clamp-1">{recipe.title}</h3>
                  <p className="text-gray-600 text-sm mb-3 line-clamp-2">{recipe.description}</p>
                  <div className="flex justify-between items-center text-sm text-gray-500">
                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>{recipe.cookTime}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span>{formatDate(recipe.usedDate)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {/* Recipe modal */}
      {selectedRecipe && (
        <RecipeDetailsModal 
          recipe={selectedRecipe}
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
        />
      )}
      
      {/* Navigation */}
      <Navigation activePage="home" />
    </div>
  );
}