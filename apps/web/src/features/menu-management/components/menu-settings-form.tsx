'use client';

import { useId, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { DEFAULT_MENU_VIEWS, type DefaultMenuView, type MenuSettingsDto } from '@snapscan/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import {
  useAdminMenuSettingsQuery,
  useUpdateMenuSettingsMutation,
} from '../hooks/use-menu-management';

export function MenuSettingsPanel({ businessId }: { businessId: string }) {
  const settingsQuery = useAdminMenuSettingsQuery(businessId);

  if (settingsQuery.isLoading || !settingsQuery.data) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-44 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <MenuSettingsFormInner
      key={`${settingsQuery.data.businessId}-${settingsQuery.data.updatedAt}`}
      businessId={businessId}
      initial={settingsQuery.data}
    />
  );
}

function MenuSettingsFormInner({
  businessId,
  initial,
}: {
  businessId: string;
  initial: MenuSettingsDto;
}) {
  const [showProductImages, setShowProductImages] = useState(initial.showProductImages);
  const [showDescriptions, setShowDescriptions] = useState(initial.showDescriptions);
  const [showDietaryIndicators, setShowDietaryIndicators] = useState(initial.showDietaryIndicators);
  const [showUnavailableItems, setShowUnavailableItems] = useState(initial.showUnavailableItems);
  const [showFeaturedItems, setShowFeaturedItems] = useState(initial.showFeaturedItems);
  const [showSocialLinks, setShowSocialLinks] = useState(initial.showSocialLinks);
  const [defaultMenuView, setDefaultMenuView] = useState<DefaultMenuView>(initial.defaultMenuView);

  const defaultViewId = useId();
  const updateMutation = useUpdateMenuSettingsMutation(businessId);

  const toggles: Array<{
    id: string;
    label: string;
    description: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
  }> = [
    {
      id: 'setting-images',
      label: 'Show Product Images',
      description: 'Display uploaded product thumbnails in customer menu cards.',
      checked: showProductImages,
      onChange: setShowProductImages,
    },
    {
      id: 'setting-descriptions',
      label: 'Show Descriptions',
      description: 'Show item descriptions and ingredient notes beneath product titles.',
      checked: showDescriptions,
      onChange: setShowDescriptions,
    },
    {
      id: 'setting-dietary',
      label: 'Show Dietary Indicators',
      description: 'Display Veg, Non-Veg, Vegan, Egg, Jain, and Gluten-Free icons.',
      checked: showDietaryIndicators,
      onChange: setShowDietaryIndicators,
    },
    {
      id: 'setting-unavailable',
      label: 'Show Out-of-Stock Items',
      description:
        'Keep out-of-stock products visible with an "Out of Stock" badge instead of hiding them.',
      checked: showUnavailableItems,
      onChange: setShowUnavailableItems,
    },
    {
      id: 'setting-featured',
      label: 'Show Featured Section',
      description: 'Highlight featured items prominently at the top of the digital menu.',
      checked: showFeaturedItems,
      onChange: setShowFeaturedItems,
    },
    {
      id: 'setting-social',
      label: 'Show Social Media Links',
      description: 'Display active social profile links on the public menu experience.',
      checked: showSocialLinks,
      onChange: setShowSocialLinks,
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateMutation.mutateAsync({
        showProductImages,
        showDescriptions,
        showDietaryIndicators,
        showUnavailableItems,
        showFeaturedItems,
        showSocialLinks,
        defaultMenuView,
      });
      toast.success('Menu display settings saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save settings');
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)}>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Menu Display &amp; Visibility Settings</CardTitle>
          <CardDescription>
            Control how menu cards, dietary indicators, unavailable items, and social links appear
            in previews and customer views.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2.5">
            {toggles.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/20 p-3.5"
              >
                <div>
                  <label htmlFor={item.id} className="text-sm font-medium text-foreground">
                    {item.label}
                  </label>
                  <p className="text-xs text-muted-foreground">{item.description}</p>
                </div>
                <Switch id={item.id} checked={item.checked} onCheckedChange={item.onChange} />
              </div>
            ))}
          </div>

          <div className="space-y-1.5 rounded-xl border border-border bg-muted/20 p-3.5">
            <label htmlFor={defaultViewId} className="text-sm font-medium text-foreground">
              Default Customer Layout
            </label>
            <p className="text-xs text-muted-foreground">
              Choose whether customers initially see a visual card grid or a compact list view.
            </p>
            <Select
              id={defaultViewId}
              value={defaultMenuView}
              onChange={(e) => setDefaultMenuView(e.target.value as DefaultMenuView)}
              className="mt-1 max-w-xs"
            >
              {DEFAULT_MENU_VIEWS.map((view) => (
                <option key={view} value={view}>
                  {view === 'GRID' ? 'Visual Card Grid' : 'Compact List View'}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Save Display Settings
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
