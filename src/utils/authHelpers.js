const dashboardRoutes = {
  learner: '/learner',
  teacher: '/teacher',
  alumni: '/alumni',
};

export function getRolePath(role) {
  const destination = dashboardRoutes[role];
  if (!destination) throw new Error('Invalid account role');
  return destination;
}

export function validateRoleEmail(email, role) {
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return false;
  return role === 'alumni' || ((role === 'learner' || role === 'teacher') && /@xime\.org$/i.test(email));
}

export function friendlyAuthError(error) {
  if (error?.code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found'].includes(error?.code)) {
    return 'Email or password is incorrect.';
  }
  if (error?.code === 'auth/email-already-in-use') return 'An account already uses this email. Log in or recover your profile.';
  if (error?.code === 'auth/weak-password') return 'Choose a password with at least 6 characters.';
  if (error?.code === 'auth/network-request-failed' || error?.code === 'unavailable') return 'Network connection problem. Check your connection and try again.';
  if (error?.code === 'permission-denied' || error?.code === 'firestore/permission-denied') {
    return 'Firestore denied this request. Check the deployed security rules or contact the project administrator.';
  }
  if (error?.code === 'auth/popup-closed-by-user') return 'Google sign-in was cancelled.';
  if (error?.code === 'auth/popup-blocked') return 'Your browser blocked the Google sign-in popup.';
  return error?.message || 'Something went wrong. Please try again.';
}
