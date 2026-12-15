'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, MoreHorizontal, Pencil, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/patterns/PageHeader';
import { DataTable } from '@/components/patterns/DataTable';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { fetchApi } from '@/lib/api';
import { useAuthStore } from '@/features/auth/store';

type UserRecord = {
  id: number;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  email: string;
  phone: string | null;
  username: string;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  user_type: { id: number; name: string } | null;
  roles: Array<{ id: number; name: string }>;
};

type UsersResponse = { data: UserRecord[]; meta: { totalItems: number } };
type RoleRecord = {
  id: number;
  name: string;
  description: string | null;
  assignable_user_type_id: number | null;
};
type RolesResponse = { data: RoleRecord[]; meta: { totalItems: number } };

function displayName(user: UserRecord) {
  return [user.first_name, user.middle_name, user.last_name].filter(Boolean).join(' ');
}

function isAdministrator(user: UserRecord) {
  return user.user_type?.name === 'Admin'
    || user.user_type?.name === 'Super Admin'
    || user.roles.some((role) => ['Administrator', 'Read Only Administrator', 'Super Administrator'].includes(role.name));
}

export default function UsersListPage() {
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserRecord | null>(null);
  const [selectedAccess, setSelectedAccess] = useState<'Administrator' | 'Read Only Administrator'>('Administrator');
  const [viewUser, setViewUser] = useState<UserRecord | null>(null);
  const [editUser, setEditUser] = useState<UserRecord | null>(null);
  const [editForm, setEditForm] = useState({ first_name: '', middle_name: '', last_name: '', username: '', phone: '' });
  const [rolesUser, setRolesUser] = useState<UserRecord | null>(null);
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);
  const queryClient = useQueryClient();
  const activeRole = useAuthStore((state) => state.activeRole);
  const authUser = useAuthStore((state) => state.user);
  const hasRestrictedUserManagement = authUser?.roles.some((role) =>
    role === 'Read Only Administrator' || role === 'Analytics',
  ) ?? false;
  const canEditRoles = !hasRestrictedUserManagement && (activeRole === 'Admin'
    || activeRole === 'Super Admin'
    || authUser?.userType === 'Admin'
    || authUser?.userType === 'Super Admin');
  const canManageUsers = !hasRestrictedUserManagement;
  const { data, isLoading } = useQuery({
    queryKey: ['erp-settings-users', search],
    queryFn: () => {
      const query = new URLSearchParams({ limit: '100', orderBy: 'createdAt:DESC' });
      if (search.trim()) query.set('search', search.trim());
      return fetchApi<UsersResponse>(`/api/v1/users?${query.toString()}`);
    },
  });
  const { data: rolesData, isLoading: isLoadingRoles } = useQuery({
    queryKey: ['erp-settings-roles-for-users'],
    queryFn: () => fetchApi<RolesResponse>('/api/v1/roles?limit=100&orderBy=name:ASC'),
  });
  const updateAdministratorAccess = useMutation({
    mutationFn: ({ userId, roleName }: { userId: number; roleName: 'Administrator' | 'Read Only Administrator' }) =>
      fetchApi(`/api/v1/roles/users/${userId}/administrator-access`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleName }),
      }),
    onSuccess: (_, variables) => {
      toast.success(variables.roleName === 'Read Only Administrator'
        ? 'Read-only administrator access assigned.'
        : 'Administrator access assigned.');
      setSelectedUser(null);
      void queryClient.invalidateQueries({ queryKey: ['erp-settings-users'] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to update administrator access.'),
  });
  const updateUser = useMutation({
    mutationFn: ({ userId, values }: { userId: number; values: typeof editForm }) =>
      fetchApi(`/api/v1/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: values.first_name,
          middle_name: values.middle_name || null,
          last_name: values.last_name,
          username: values.username,
          ...(values.phone.trim() ? { phone: values.phone.trim() } : {}),
        }),
      }),
    onSuccess: () => {
      toast.success('User profile updated.');
      setEditUser(null);
      void queryClient.invalidateQueries({ queryKey: ['erp-settings-users'] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to update user profile.'),
  });
  const replaceUserRoles = useMutation({
    mutationFn: ({ userId, roleIds }: { userId: number; roleIds: number[] }) =>
      fetchApi(`/api/v1/roles/users/${userId}/roles`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roleIds }),
      }),
    onSuccess: () => {
      toast.success('User roles updated.');
      setRolesUser(null);
      void queryClient.invalidateQueries({ queryKey: ['erp-settings-users'] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : 'Unable to update user roles.'),
  });
  const users = data?.data ?? [];
  const availableRoles = rolesData?.data ?? [];
  const columns = [
    { header: 'User', accessorKey: 'email', cell: ({ row }: { row: { original: UserRecord } }) => { const user = row.original; return <div className="flex items-center gap-3"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">{user.first_name.slice(0, 1).toUpperCase()}{user.last_name.slice(0, 1).toUpperCase()}</div><div><div className="font-medium text-text">{displayName(user)}</div><div className="text-xs text-text-muted">{user.email}</div></div></div>; } },
    { header: 'Username', accessorKey: 'username', cell: ({ row }: { row: { original: UserRecord } }) => <span className="font-mono text-sm">{row.original.username}</span> },
    { header: 'Role(s)', accessorKey: 'roles', cell: ({ row }: { row: { original: UserRecord } }) => <div className="flex flex-wrap gap-1">{row.original.roles.length ? row.original.roles.map((role) => <span key={role.id} className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-xs font-medium">{role.name}</span>) : <span className="text-text-muted">—</span>}</div> },
    { header: 'User type', accessorKey: 'user_type', cell: ({ row }: { row: { original: UserRecord } }) => <span>{row.original.user_type?.name ?? '—'}</span> },
    { header: 'Email', accessorKey: 'emailVerifiedAt', cell: ({ row }: { row: { original: UserRecord } }) => <span className={row.original.emailVerifiedAt ? 'text-success' : 'text-text-muted'}>{row.original.emailVerifiedAt ? 'Verified' : 'Unverified'}</span> },
    { header: 'Last active', accessorKey: 'lastLoginAt', cell: ({ row }: { row: { original: UserRecord } }) => row.original.lastLoginAt ? <span className="text-text-muted">{new Date(row.original.lastLoginAt).toLocaleString()}</span> : <span className="text-text-muted">Never</span> },
    {
      header: 'Actions',
      id: 'actions',
      cell: ({ row }: { row: { original: UserRecord } }) => {
        const user = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger className="inline-flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-surface-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
              <MoreHorizontal className="h-4 w-4" />
              <span className="sr-only">Actions for {displayName(user)}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuItem className="flex cursor-pointer items-center gap-2" onClick={() => setViewUser(user)}>
                <Eye className="h-4 w-4" />
                View user
              </DropdownMenuItem>
              {canManageUsers && <DropdownMenuItem
                className="flex cursor-pointer items-center gap-2"
                onClick={() => {
                  setEditForm({
                    first_name: user.first_name,
                    middle_name: user.middle_name ?? '',
                    last_name: user.last_name,
                    username: user.username,
                    phone: user.phone ?? '',
                  });
                  setEditUser(user);
                }}
              >
                <Pencil className="h-4 w-4" />
                Edit user
              </DropdownMenuItem>}
              {canEditRoles && canManageUsers && <DropdownMenuItem
                className="flex cursor-pointer items-center gap-2"
                onClick={() => {
                  setSelectedRoleIds(user.roles.map((role) => role.id));
                  setRolesUser(user);
                }}
              >
                <ShieldCheck className="h-4 w-4" />
                Edit roles
              </DropdownMenuItem>}
              {canEditRoles && isAdministrator(user) && <DropdownMenuSeparator />}
              {canEditRoles && isAdministrator(user) && (
              <DropdownMenuItem
                className="flex cursor-pointer items-center gap-2"
                onClick={() => {
                  setSelectedAccess(user.roles.some((role) => role.name === 'Read Only Administrator')
                    ? 'Read Only Administrator'
                    : 'Administrator');
                  setSelectedUser(user);
                }}
              >
                <ShieldCheck className="h-4 w-4" />
                Manage administrator access
              </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  return <div className="mx-auto max-w-7xl space-y-6 pb-20">
    <PageHeader title="Users" description="Users visible within your permitted scope." />
    <div className="flex items-center gap-4 rounded-xl border border-border bg-surface p-4"><div className="relative max-w-sm flex-1"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><Input placeholder="Search by name, email, username, or phone..." className="h-10 w-full pl-9" value={search} onChange={(event) => setSearch(event.target.value)} /></div><span className="text-sm text-text-muted">{data?.meta.totalItems ?? 0} user{data?.meta.totalItems === 1 ? '' : 's'}</span></div>
    <div className="rounded-xl border border-border bg-surface"><DataTable data={users} columns={columns} isLoading={isLoading} emptyMessage="No users match the current scope or search." pageSize={20} /></div>
    <Dialog open={Boolean(selectedUser)} onOpenChange={(open) => !open && setSelectedUser(null)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Manage administrator access</DialogTitle>
          <DialogDescription>
            Choose the access level for {selectedUser ? displayName(selectedUser) : 'this user'}. This replaces their current ERP roles.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input type="radio" name="administrator-access" value="Administrator" checked={selectedAccess === 'Administrator'} onChange={() => setSelectedAccess('Administrator')} className="mt-1" />
            <span><span className="block font-medium text-text">Administrator</span><span className="text-sm text-text-muted">Full ERP access according to the Administrator role.</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
            <input type="radio" name="administrator-access" value="Read Only Administrator" checked={selectedAccess === 'Read Only Administrator'} onChange={() => setSelectedAccess('Read Only Administrator')} className="mt-1" />
            <span><span className="block font-medium text-text">Read Only Administrator</span><span className="text-sm text-text-muted">Can view ERP records and reports but cannot create, edit, approve, or delete data.</span></span>
          </label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setSelectedUser(null)} disabled={updateAdministratorAccess.isPending}>Cancel</Button>
          <Button onClick={() => selectedUser && updateAdministratorAccess.mutate({ userId: selectedUser.id, roleName: selectedAccess })} disabled={updateAdministratorAccess.isPending}>
            {updateAdministratorAccess.isPending ? 'Saving…' : 'Save access'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(viewUser)} onOpenChange={(open) => !open && setViewUser(null)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{viewUser ? displayName(viewUser) : 'User details'}</DialogTitle>
          <DialogDescription>Profile and access details for this user.</DialogDescription>
        </DialogHeader>
        {viewUser && <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-3 text-sm">
          <dt className="text-text-muted">Email</dt><dd className="break-all text-text">{viewUser.email}</dd>
          <dt className="text-text-muted">Username</dt><dd className="text-text">{viewUser.username}</dd>
          <dt className="text-text-muted">Phone</dt><dd className="text-text">{viewUser.phone ?? '—'}</dd>
          <dt className="text-text-muted">User type</dt><dd className="text-text">{viewUser.user_type?.name ?? '—'}</dd>
          <dt className="text-text-muted">Roles</dt><dd className="text-text">{viewUser.roles.map((role) => role.name).join(', ') || '—'}</dd>
          <dt className="text-text-muted">Email status</dt><dd className="text-text">{viewUser.emailVerifiedAt ? 'Verified' : 'Unverified'}</dd>
          <dt className="text-text-muted">Last active</dt><dd className="text-text">{viewUser.lastLoginAt ? new Date(viewUser.lastLoginAt).toLocaleString() : 'Never'}</dd>
        </dl>}
        <DialogFooter><Button variant="outline" onClick={() => setViewUser(null)}>Close</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(editUser)} onOpenChange={(open) => !open && setEditUser(null)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit user</DialogTitle>
          <DialogDescription>Email is kept read-only. Passwords are changed through the account security flow.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">First name<Input value={editForm.first_name} onChange={(event) => setEditForm((current) => ({ ...current, first_name: event.target.value }))} /></label>
          <label className="grid gap-1 text-sm font-medium">Last name<Input value={editForm.last_name} onChange={(event) => setEditForm((current) => ({ ...current, last_name: event.target.value }))} /></label>
          <label className="grid gap-1 text-sm font-medium">Middle name<Input value={editForm.middle_name} onChange={(event) => setEditForm((current) => ({ ...current, middle_name: event.target.value }))} /></label>
          <label className="grid gap-1 text-sm font-medium">Username<Input value={editForm.username} onChange={(event) => setEditForm((current) => ({ ...current, username: event.target.value }))} /></label>
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">Phone number<Input placeholder="+234..." value={editForm.phone} onChange={(event) => setEditForm((current) => ({ ...current, phone: event.target.value }))} /></label>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setEditUser(null)} disabled={updateUser.isPending}>Cancel</Button>
          <Button onClick={() => editUser && updateUser.mutate({ userId: editUser.id, values: editForm })} disabled={updateUser.isPending || !editForm.first_name.trim() || !editForm.last_name.trim() || !editForm.username.trim()}>{updateUser.isPending ? 'Saving…' : 'Save changes'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={Boolean(rolesUser)} onOpenChange={(open) => !open && setRolesUser(null)}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit roles</DialogTitle>
          <DialogDescription>
            Select the roles assigned to {rolesUser ? displayName(rolesUser) : 'this user'}. Read Only Administrator and Analytics cannot be combined with other roles.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {isLoadingRoles ? <p className="text-sm text-text-muted">Loading roles…</p> : availableRoles
            .filter((role) => !role.assignable_user_type_id || role.assignable_user_type_id === rolesUser?.user_type?.id)
            .map((role) => {
            const checked = selectedRoleIds.includes(role.id);
            const isRestrictedRole = role.name === 'Read Only Administrator' || role.name === 'Analytics';
            const anotherRoleSelected = selectedRoleIds.some((id) => id !== role.id);
            const hasRestrictedRoleSelected = selectedRoleIds.some((id) => {
              const selectedRole = availableRoles.find((item) => item.id === id)?.name;
              return selectedRole === 'Read Only Administrator' || selectedRole === 'Analytics';
            });
            const isDisabled = (isRestrictedRole && anotherRoleSelected) || (!isRestrictedRole && hasRestrictedRoleSelected);
            return <label key={role.id} className={`flex items-start gap-3 rounded-lg border p-3 ${isDisabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${checked ? 'border-primary bg-primary/5' : 'border-border'}`}>
              <input
                type="checkbox"
                checked={checked}
                disabled={isDisabled}
                onChange={() => setSelectedRoleIds((current) => checked ? current.filter((id) => id !== role.id) : [...current, role.id])}
                className="mt-1"
              />
              <span><span className="block font-medium text-text">{role.name}</span>{role.description && <span className="text-sm text-text-muted">{role.description}</span>}</span>
            </label>;
          })}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setRolesUser(null)} disabled={replaceUserRoles.isPending}>Cancel</Button>
          <Button onClick={() => rolesUser && replaceUserRoles.mutate({ userId: rolesUser.id, roleIds: selectedRoleIds })} disabled={replaceUserRoles.isPending || selectedRoleIds.length === 0}>
            {replaceUserRoles.isPending ? 'Saving…' : 'Save roles'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
