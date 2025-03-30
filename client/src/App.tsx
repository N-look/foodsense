import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Camera from "@/pages/Camera";
import Processing from "@/pages/Processing";
import Results from "@/pages/Results";
import Recipes from "@/pages/Recipes";
import RecipeSuggestions from "@/pages/RecipeSuggestions";
import RecipePrompt from "@/pages/RecipePrompt";
import AutoRecipes from "@/pages/AutoRecipes";
import CookingInstructions from "@/pages/CookingInstructions";
import AuthPage from "@/pages/auth-page";
import { useState } from "react";

function Router() {
  // State for recognized items and selected location to pass between pages
  const [recognizedItems, setRecognizedItems] = useState<any[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<string>("Fridge");
  const [capturedImages, setCapturedImages] = useState<string[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState<number>(0);
  const [sessionItems, setSessionItems] = useState<any[]>([]);
  
  // Handle a new image capture
  const handleImageCapture = (imageData: string) => {
    setCapturedImages(prev => [...prev, imageData]);
  };
  
  // Handle recognition results from one image
  const handleRecognitionComplete = (items: any[]) => {
    // Add newly recognized items to session items
    setSessionItems(prev => {
      // Create a combined list, avoiding duplicates by name
      const names = new Set(prev.map(item => item.name.toLowerCase()));
      const newItems = items.filter(item => !names.has(item.name.toLowerCase()));
      return [...prev, ...newItems];
    });
    
    // Update recognized items with all items from the session
    setRecognizedItems(prev => {
      // Add new items from this image to the total recognized items
      const existingNames = new Set(prev.map(item => item.name.toLowerCase()));
      const uniqueNewItems = items.filter(item => !existingNames.has(item.name.toLowerCase()));
      return [...prev, ...uniqueNewItems];
    });
  };
  
  // Handle taking a new photo after processing the current one
  const handleTakeMorePhotos = () => {
    setCurrentImageIndex(capturedImages.length);
  };
  
  // Reset the session for a new scan session
  const resetSession = () => {
    setCapturedImages([]);
    setRecognizedItems([]);
    setSessionItems([]);
    setCurrentImageIndex(0);
  };
  
  return (
    <Switch>
      {/* Protected routes that require authentication */}
      <ProtectedRoute path="/" component={() => <Home onStartNewSession={resetSession} />} />
      <ProtectedRoute path="/camera" component={() => 
        <Camera 
          onImageCaptured={handleImageCapture}
          captureCount={capturedImages.length}
        />
      } />
      <ProtectedRoute path="/processing" component={() => 
        <Processing 
          imageData={capturedImages[currentImageIndex] || null}
          onRecognitionComplete={handleRecognitionComplete}
          imageIndex={currentImageIndex}
          totalImages={capturedImages.length}
          selectedLocation={selectedLocation}
        />
      } />
      <ProtectedRoute path="/results" component={() => 
        <Results 
          recognizedItems={recognizedItems}
          selectedLocation={selectedLocation}
          onLocationChange={setSelectedLocation}
          onTakeMorePhotos={handleTakeMorePhotos}
          capturedImagesCount={capturedImages.length}
        />
      } />
      <ProtectedRoute path="/recipes" component={Recipes} />
      <ProtectedRoute path="/recipe-suggestions" component={RecipeSuggestions} />
      <ProtectedRoute path="/recipe-prompt" component={RecipePrompt} />
      <ProtectedRoute path="/auto-recipes" component={AutoRecipes} />
      <ProtectedRoute path="/cooking-instructions" component={CookingInstructions} />
      
      {/* Public routes */}
      <Route path="/auth">
        <AuthPage />
      </Route>
      <Route>
        <NotFound />
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <div className="relative min-h-screen flex flex-col bg-gray-100">
          <Router />
          <Toaster />
        </div>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
