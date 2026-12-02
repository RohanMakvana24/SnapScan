'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowLeft, Loader2, Lock, Save } from 'lucide-react';
import type { AdminBusinessDetailDto, BusinessCategoryDto } from '@snapscan/shared';
import { AdminShell } from '@/components/layouts/admin-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import {
  useAdminBusinessDetailQuery,
  useBusinessCategoriesQuery,
  useUpdateBusinessMutation,
} from '@/features/admin-businesses/hooks/use-admin-businesses';
import { toast } from '@/hooks/use-toast';

function EditBusinessForm({
  business,
  categories,
}: {
  business: AdminBusinessDetailDto;
  categories: BusinessCategoryDto[];
}) {
  const router = useRouter();
  const updateMutation = useUpdateBusinessMutation(business.id);

  const [name, setName] = useState(business.name);
  const [slug, setSlug] = useState(business.slug);
  const [categoryId, setCategoryId] = useState(business.category?.id ?? categories[0]?.id ?? '');
  const [tagline, setTagline] = useState(business.tagline ?? '');
  const [description, setDescription] = useState(business.description ?? '');
  const [email, setEmail] = useState(business.email ?? '');
  const [phone, setPhone] = useState(business.phone ?? '');
  const [whatsappNumber, setWhatsappNumber] = useState(business.whatsappNumber ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(business.websiteUrl ?? '');
  const [currency, setCurrency] = useState(business.currency);
  const [timezone, setTimezone] = useState(business.timezone);
  const [defaultLanguage, setDefaultLanguage] = useState(business.defaultLanguage);
  const [addressLine1, setAddressLine1] = useState(business.address?.addressLine1 ?? '');
  const [addressLine2, setAddressLine2] = useState(business.address?.addressLine2 ?? '');
  const [city, setCity] = useState(business.address?.city ?? '');
  const [stateName, setStateName] = useState(business.address?.state ?? '');
  const [country, setCountry] = useState(business.address?.country ?? 'India');
  const [postalCode, setPostalCode] = useState(business.address?.postalCode ?? '');
  const [googleMapsUrl, setGoogleMapsUrl] = useState(business.address?.googleMapsUrl ?? '');

  const isSlugLocked = Boolean(business.publishedAt || business.publicationStatus === 'PUBLISHED');

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateMutation.mutateAsync({
        name: name.trim(),
        ...(!isSlugLocked ? { slug: slug.trim().toLowerCase() } : {}),
        categoryId,
        tagline: tagline.trim() || null,
        description: description.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        whatsappNumber: whatsappNumber.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        currency,
        timezone,
        defaultLanguage,
        address: {
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2.trim() || null,
          city: city.trim(),
          state: stateName.trim(),
          country: country.trim(),
          postalCode: postalCode.trim(),
          googleMapsUrl: googleMapsUrl.trim() || null,
        },
      });
      toast.success('Business details saved');
      router.push(`/admin/businesses/${business.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update business');
    }
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">General Identity</CardTitle>
          <CardDescription>Name, category, slug, and public contact info</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="edit-name" className="text-sm font-medium">
              Business Name
            </label>
            <Input id="edit-name" required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-slug" className="flex items-center gap-1.5 text-sm font-medium">
              Public Slug
              {isSlugLocked ? <Lock className="h-3.5 w-3.5 text-muted-foreground" /> : null}
            </label>
            <Input
              id="edit-slug"
              disabled={isSlugLocked}
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              className="font-mono text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="edit-cat" className="text-sm font-medium">
              Category
            </label>
            <Select
              id="edit-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1.5">
              <label htmlFor="edit-curr" className="text-sm font-medium">
                Currency
              </label>
              <Input
                id="edit-curr"
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-tz" className="text-sm font-medium">
                Timezone
              </label>
              <Input id="edit-tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-lang" className="text-sm font-medium">
                Language
              </label>
              <Input
                id="edit-lang"
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="edit-tagline" className="text-sm font-medium">
              Tagline
            </label>
            <Input id="edit-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="edit-desc" className="text-sm font-medium">
              Description
            </label>
            <Textarea
              id="edit-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="edit-email" className="text-sm font-medium">
              Email
            </label>
            <Input
              id="edit-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-phone" className="text-sm font-medium">
              Phone
            </label>
            <Input id="edit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-whatsapp" className="text-sm font-medium">
              WhatsApp Contact
            </label>
            <Input
              id="edit-whatsapp"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-web" className="text-sm font-medium">
              Website URL
            </label>
            <Input
              id="edit-web"
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Physical Location</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="edit-a1" className="text-sm font-medium">
              Address Line 1
            </label>
            <Input
              id="edit-a1"
              required
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="edit-a2" className="text-sm font-medium">
              Address Line 2
            </label>
            <Input
              id="edit-a2"
              value={addressLine2}
              onChange={(e) => setAddressLine2(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-city" className="text-sm font-medium">
              City
            </label>
            <Input id="edit-city" required value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-state" className="text-sm font-medium">
              State
            </label>
            <Input
              id="edit-state"
              required
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-country" className="text-sm font-medium">
              Country
            </label>
            <Input
              id="edit-country"
              required
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="edit-postal" className="text-sm font-medium">
              Postal Code
            </label>
            <Input
              id="edit-postal"
              required
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="edit-maps" className="text-sm font-medium">
              Google Maps URL
            </label>
            <Input
              id="edit-maps"
              type="url"
              value={googleMapsUrl}
              onChange={(e) => setGoogleMapsUrl(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-end gap-3">
        <Button variant="outline" type="button" asChild>
          <Link href={`/admin/businesses/${business.id}`}>Cancel</Link>
        </Button>
        <Button type="submit" disabled={updateMutation.isPending}>
          {updateMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export default function EditBusinessPage() {
  const params = useParams<{ businessId: string }>();
  const businessId = params.businessId;

  const detailQuery = useAdminBusinessDetailQuery(businessId);
  const categoriesQuery = useBusinessCategoriesQuery();

  return (
    <AdminShell activeSection="businesses">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href={`/admin/businesses/${businessId}`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Workspace
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">Edit Business Configuration</h1>
          <p className="text-sm text-muted-foreground">
            Update core storefront metadata, contact links, locale settings, and physical address.
          </p>
        </div>

        {detailQuery.isLoading || !detailQuery.data ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <EditBusinessForm
            key={`${detailQuery.data.id}-${detailQuery.data.updatedAt}`}
            business={detailQuery.data}
            categories={categoriesQuery.data ?? []}
          />
        )}
      </div>
    </AdminShell>
  );
}
