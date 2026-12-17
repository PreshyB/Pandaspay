import { getToken } from './session';

const KEY = 'paytight.testAdminName';

/**
 * Who is acting, while sign-in is not enforced (test mode). Signed in, the server uses the person's account
 * and this is ignored. In test mode it lets two different "admins" take the two steps of a refund approval.
 */
export function testAdminName(): string {
  try {
    return localStorage.getItem(KEY) || 'admin-test';
  } catch {
    return 'admin-test';
  }
}

export function setTestAdminName(name: string) {
  try {
    localStorage.setItem(KEY, name.trim() || 'admin-test');
  } catch {
    /* the name just resets next time */
  }
}

export const isSignedIn = () => !!getToken();
