import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { InventoryItem, InsertInventoryItem } from '@shared/schema';

export function useInventory() {
  // Fetch all inventory items
  const { data: inventoryItems = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['/api/inventory'],
  });

  // Fetch inventory items by location
  const { data: fridgeItems = [], isLoading: isLoadingFridge } = useQuery({
    queryKey: ['/api/inventory', 'Fridge'],
    queryFn: async () => {
      const response = await fetch('/api/inventory?location=Fridge', {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to fetch fridge inventory');
      return response.json();
    },
    enabled: true
  });
  
  // Get Cabinet items
  const { data: cabinetItems = [], isLoading: isLoadingCabinet } = useQuery({
    queryKey: ['/api/inventory', 'Cabinet'],
    queryFn: async () => {
      const response = await fetch('/api/inventory?location=Cabinet', {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to fetch cabinet inventory');
      return response.json();
    },
    enabled: true
  });
  
  // Get expiring items (within 7 days by default)
  const { data: expiringItems = [], isLoading: isLoadingExpiring } = useQuery({
    queryKey: ['/api/inventory', 'expiring'],
    queryFn: async () => {
      const response = await fetch('/api/inventory?expiring=true&days=7', {
        credentials: 'include'
      });
      if (!response.ok) throw new Error('Failed to fetch expiring items');
      return response.json();
    },
    enabled: true
  });

  // Add a new inventory item
  const addInventoryItem = useMutation({
    mutationFn: async (newItem: InsertInventoryItem) => {
      const response = await apiRequest('POST', '/api/inventory', newItem);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inventory'] });
    }
  });

  // Update an inventory item
  const updateInventoryItem = useMutation({
    mutationFn: async ({ id, data }: { id: number, data: Partial<InsertInventoryItem> }) => {
      const response = await apiRequest('PUT', `/api/inventory/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inventory'] });
    }
  });

  // Delete an inventory item
  const deleteInventoryItem = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/inventory/${id}`);
      return id;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inventory'] });
    }
  });

  // Helper function to get items by location (returns data, not a hook)
  const getItemsByLocation = (location: string) => {
    if (location === 'Fridge') return fridgeItems;
    if (location === 'Cabinet') return cabinetItems;
    if (location === 'Expiring') return expiringItems;
    return inventoryItems;
  };
  
  // Helper function to get loading state by location
  const getLoadingStateByLocation = (location: string) => {
    if (location === 'Fridge') return isLoadingFridge;
    if (location === 'Cabinet') return isLoadingCabinet;
    if (location === 'Expiring') return isLoadingExpiring;
    return isLoading;
  };
  
  // Calculate and return the expiring items count
  const expiringItemsCount = expiringItems.length;

  return {
    inventoryItems,
    fridgeItems,
    cabinetItems,
    expiringItems,
    expiringItemsCount,
    isLoading,
    isLoadingFridge,
    isLoadingCabinet,
    isLoadingExpiring,
    isError,
    refetch,
    getItemsByLocation,
    getLoadingStateByLocation,
    addInventoryItem,
    updateInventoryItem,
    deleteInventoryItem
  };
}
