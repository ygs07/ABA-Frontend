'use client';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { updateProfileSchema, UpdateProfileInput } from '@/features/auth/schemas';
import { updateProfile } from '@/features/auth/api/profile.api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/store';

export default function ProfilePage() {
  const [isLoading, setIsLoading] = useState(false);
  const { user, updateUser } = useAuthStore();

  const { register, handleSubmit, formState: { errors, isDirty }, reset } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema) as any,
    defaultValues: {
      name: user?.name ?? '',
      username: user?.username ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
    },
  });

  useEffect(() => {
    if (!user) return;
    reset({
      name: user.name,
      username: user.username ?? '',
      email: user.email,
      phone: user.phone ?? '',
    });
  }, [reset, user]);

  const onSubmit = async (data: UpdateProfileInput) => {
    setIsLoading(true);
    try {
      const updatedUser = await updateProfile(data);
      updateUser(updatedUser);
      toast.success('Profile updated successfully');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-start gap-8">
        {/* Avatar Section - placeholder for ImageUploader */}
        <div className="flex-shrink-0 flex flex-col items-center gap-4">
          <div className="w-24 h-24 rounded-full bg-surface-2 border border-border flex items-center justify-center text-text-muted text-3xl font-medium">
            AU
          </div>
          <Button variant="outline" size="sm">Change photo</Button>
        </div>

        {/* Form Section */}
        <div className="flex-1 max-w-2xl">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full name"
                {...register('name')}
                error={errors.name?.message}
              />
              <Input
                label="Phone number"
                type="phone"
                {...register('phone')}
                error={errors.phone?.message}
              />
              <Input
                label="Username"
                autoComplete="username"
                {...register('username')}
                error={errors.username?.message}
                helperText="Used to sign in. Lowercase letters, numbers, dots, underscores, and hyphens only."
              />
              <div className="sm:col-span-2">
                <Input
                  label="Email address"
                  type="email"
                  {...register('email')}
                  error={errors.email?.message}
                  helperText="Your email address cannot be changed here."
                  readOnly
                  className="bg-surface-2 text-text-muted"
                />
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <Button type="submit" disabled={!isDirty || isLoading}>
                {isLoading ? 'Saving...' : 'Save changes'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
