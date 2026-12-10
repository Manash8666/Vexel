/**
 * Settings navigation items for the settings sidebar.
 * Extracted for reuse and to allow cloud overlay to filter items.
 */

export interface SettingsNavItem {
  id: string;
  label: string;
  path: string;
}

export const SETTINGS_NAV_ITEMS: SettingsNavItem[] = [
  { id: 'general', label: 'General', path: '/vexel/settings/general' },
  { id: 'agent', label: 'Agent', path: '/vexel/settings/agent' },
  { id: 'users', label: 'Users', path: '/vexel/settings/users' },
  { id: 'redirects', label: 'Redirects', path: '/vexel/settings/redirects' },
  { id: 'security', label: 'Security', path: '/vexel/settings/security' },
  { id: 'email', label: 'Email', path: '/vexel/settings/email' },
  { id: 'templates', label: 'Templates', path: '/vexel/settings/templates' },
  { id: 'updates', label: 'Updates', path: '/vexel/settings/updates' },
];
