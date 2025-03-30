import { useState } from 'react';
import { Bell, BellRing, XCircle } from 'lucide-react';
import { useInventory } from '@/hooks/useInventory';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { capitalizeWords } from '@/lib/utils';
import { InventoryItem } from '@shared/schema';

export default function ExpiryNotifications() {
  const [isOpen, setIsOpen] = useState(false);
  const { expiringItems, isLoadingExpiring, expiringItemsCount } = useInventory();
  const { toast } = useToast();
  
  // Check if there are any expiring items that should trigger notifications
  const hasExpiringItems = expiringItemsCount > 0;
  
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={() => setIsOpen(true)}
        aria-label={hasExpiringItems ? `${expiringItemsCount} items expiring soon` : "No expiring items"}
      >
        {hasExpiringItems ? (
          <BellRing className="h-5 w-5 text-amber-500" />
        ) : (
          <Bell className="h-5 w-5" />
        )}
        
        {/* Notification badge */}
        {hasExpiringItems && (
          <span className="absolute top-0 right-0 h-4 w-4 rounded-full bg-red-500 text-[10px] font-bold flex items-center justify-center text-white">
            {expiringItemsCount}
          </span>
        )}
      </Button>
      
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-xl">Items Expiring Soon</DialogTitle>
            <DialogDescription>
              These items in your inventory will expire within 7 days
            </DialogDescription>
          </DialogHeader>
          
          <div className="py-4">
            {isLoadingExpiring ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : expiringItems.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Bell className="h-12 w-12 mx-auto mb-3 text-gray-400" />
                <p>No items expiring within the next 7 days</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                {expiringItems.map((item: InventoryItem) => {
                  // Handle the case when expiryDate might be null or undefined
                  const expiryDate = item.expiryDate ? new Date(item.expiryDate) : new Date();
                  const daysLeft = Math.ceil(
                    (expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                  );
                  
                  // Determine badge color based on days left
                  const getBadgeColor = () => {
                    if (daysLeft <= 1) return "bg-red-100 text-red-800";
                    if (daysLeft <= 3) return "bg-amber-100 text-amber-800";
                    return "bg-yellow-100 text-yellow-800";
                  };
                  
                  // Format days left text
                  const getDaysLeftText = () => {
                    if (daysLeft === 0) return "Expires today";
                    if (daysLeft === 1) return "Expires tomorrow";
                    return `Expires in ${daysLeft} days`;
                  };
                  
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <h3 className="font-medium">{capitalizeWords(item.name)}</h3>
                        <div className="text-sm text-gray-500">
                          {format(expiryDate, "MMM d, yyyy")}
                        </div>
                        <div className="flex items-center mt-1 gap-2">
                          <span className={`text-xs px-2 py-0.5 rounded ${getBadgeColor()}`}>
                            {getDaysLeftText()}
                          </span>
                          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                            {item.location}
                          </span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          toast({
                            title: "Notification dismissed",
                            description: `${capitalizeWords(item.name)} will still appear in your inventory.`,
                            duration: 3000,
                          });
                        }}
                      >
                        <XCircle className="h-5 w-5 text-gray-500" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}