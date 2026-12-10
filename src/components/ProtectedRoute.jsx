import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getRolePath } from '../utils/authHelpers';

function LoadingScreen() {
  return <div className="grid min-h-screen place-items-center bg-[#F8F5EF]">
    <div role="status" aria-label="Loading account" className="h-10 w-10 animate-spin rounded-full border-4 border-[#D8CFC1] border-t-[#A63D40]" />
  </div>;
}

export function RouteLoadingScreen() {
  return <LoadingScreen />;
}

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const { firebaseUser, userProfile, loading, profileStatus } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingScreen />;
  if (!firebaseUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (profileStatus === 'missing') return <Navigate to="/account-recovery" replace />;
  if (profileStatus === 'invalid' || profileStatus === 'error') return <Navigate to="/account-recovery" replace />;
  if (!userProfile || !userProfile.role) return <LoadingScreen />;
  if (allowedRoles.length > 0 && !allowedRoles.includes(userProfile.role)) {
    const requiredRoles = allowedRoles.map((role) => role.charAt(0).toUpperCase() + role.slice(1)).join(' or ');
    return <Navigate
      to={getRolePath(userProfile.role)}
      replace
      state={{ accessMessage: `This page is available to ${requiredRoles} accounts only. Your ${userProfile.role} dashboard is shown instead.` }}
    />;
  }
  return children;
}
