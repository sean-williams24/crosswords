import { Link, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";

export function AuthButton({ className = "" }: { className?: string }) {
  const { pathname, search, hash } = useLocation();
  const { ready, user } = useAuth();
  const destination = `${pathname}${search}${hash}`;
  const label = user ? "Player Profile" : "Sign in";
  const to = user ? "/player-profile" : "/sign-in";

  return (
    <Link aria-label={user || ready ? label : undefined} className={`auth-button ${className}`.trim()} state={user ? undefined : { returnTo: destination }} to={to}>
      <span className="auth-button__wide-label">{ready ? label : "…"}</span>
      <span aria-hidden="true" className="auth-button__compact-label">{user ? "Profile" : label}</span>
    </Link>
  );
}
