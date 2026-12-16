import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { loginAdmin, getApiErrorMessage } from "@/lib/api";
import { toast } from "sonner";

const LOGIN_FAILED = "Admin sign-in failed. Check the credentials and backend configuration.";

export default function AdminLoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");
    try {
      const session = await loginAdmin(username.trim(), password);
      sessionStorage.setItem("adminToken", session.access_token);
      sessionStorage.setItem("adminAuth", "true");
      navigate("/admin/dashboard", { replace: true });
    } catch (error) {
      const message = axios.isAxiosError(error) && error.response?.status === 401
        ? LOGIN_FAILED
        : getApiErrorMessage(error, LOGIN_FAILED);
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "var(--gradient-hero)" }} />
      <Link to="/" className="absolute left-4 top-5 z-10 inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-card hover:text-foreground sm:left-8 sm:top-8">
        <ArrowLeft className="h-4 w-4" />Back to Home
      </Link>
      <section className="glass-card relative z-10 w-full max-w-[430px] overflow-hidden">
        <div className="h-1.5 w-full bg-primary" />
        <div className="p-6 sm:p-8">
          <div className="mb-7 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-sm"><ShieldCheck className="h-6 w-6" /></span>
            <p className="section-label mt-5">ReviewRisk workspace</p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight">Admin sign in</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Sign in to access stored analyses and dashboard reporting.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-username">Username</Label>
              <Input id="admin-username" autoComplete="username" placeholder="Username" value={username} onChange={(event) => setUsername(event.target.value)} required maxLength={128} className="h-11 bg-background" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">Password</Label>
              <div className="relative">
                <Input id="admin-password" autoComplete="current-password" placeholder="Password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={256} className="h-11 bg-background pr-11" />
                <button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-muted-foreground hover:bg-secondary hover:text-foreground">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {errorMessage && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm leading-5 text-destructive">{errorMessage}</p>}
            <Button type="submit" disabled={loading} className="h-11 w-full gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LockKeyhole className="h-4 w-4" />}
              {loading ? "Signing in…" : "Sign In"}
            </Button>
          </form>

          <div className="mt-6 rounded-lg bg-secondary/65 p-3.5 text-xs leading-5 text-muted-foreground">Admin credentials must be configured by the backend operator. This demonstration login does not create an account.</div>
          <p className="mt-5 text-center text-[11px] leading-5 text-muted-foreground">Authorized access only · Sign out to revoke the current session.</p>
        </div>
      </section>
    </main>
  );
}
