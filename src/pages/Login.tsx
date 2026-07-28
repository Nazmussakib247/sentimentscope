import { useState } from "react";
import { Brain, Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { z } from "zod";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { loginSchema, signupSchema } from "@/lib/auth-schemas";

type Errors = Partial<Record<"name" | "email" | "password" | "form", string>>;

export default function Login() {
  const [isSignup, setIsSignup] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/";
  const { login, signup, loading } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    try {
      if (isSignup) {
        const data = signupSchema.parse({ name, email, password });
        await signup(data.name, data.email, data.password);
        toast.success(`Welcome, ${data.name}!`);
      } else {
        const data = loginSchema.parse({ email, password });
        await login(data.email, data.password);
        toast.success("Signed in successfully");
      }
      navigate(from, { replace: true });
    } catch (err) {
      if (err instanceof z.ZodError) {
        const next: Errors = {};
        err.issues.forEach((i) => {
          const k = i.path[0] as keyof Errors;
          if (k && !next[k]) next[k] = i.message;
        });
        setErrors(next);
      } else {
        const msg = err instanceof Error ? err.message : "Something went wrong.";
        setErrors({ form: msg });
        toast.error(msg);
      }
    }
  };

  const switchMode = () => {
    setIsSignup(!isSignup);
    setErrors({});
  };

  const inputClass = (k: keyof Errors) =>
    `w-full h-9 rounded-lg bg-secondary border px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 ${
      errors[k] ? "border-destructive" : "border-transparent"
    }`;

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="h-12 w-12 rounded-xl gradient-primary flex items-center justify-center mx-auto mb-4">
            <Brain className="h-6 w-6 text-primary-foreground" />
          </div>
          <h1 className="text-xl font-bold text-foreground">SentimentScope</h1>
          <p className="text-xs text-muted-foreground mt-1">AI-Powered Sentiment Analysis</p>
        </div>

        <form onSubmit={handleSubmit} className="stat-card" noValidate>
          <h2 className="text-sm font-semibold text-foreground mb-4">
            {isSignup ? "Create Account" : "Welcome Back"}
          </h2>

          <div className="space-y-3">
            {isSignup && (
              <div>
                <input
                  placeholder="Full Name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  autoComplete="name"
                  className={inputClass("name")}
                />
                {errors.name && <p className="text-[11px] text-destructive mt-1">{errors.name}</p>}
              </div>
            )}
            <div>
              <input
                placeholder="Email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={255}
                autoComplete={isSignup ? "email" : "username"}
                className={inputClass("email")}
              />
              {errors.email && <p className="text-[11px] text-destructive mt-1">{errors.email}</p>}
            </div>
            <div>
              <div className="relative">
                <input
                  placeholder="Password"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={100}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  className={`${inputClass("password")} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  aria-label={showPass ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                >
                  {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
              {errors.password && <p className="text-[11px] text-destructive mt-1">{errors.password}</p>}
              {isSignup && !errors.password && (
                <p className="text-[11px] text-muted-foreground mt-1">At least 8 characters</p>
              )}
            </div>
          </div>

          {errors.form && (
            <p className="text-[11px] text-destructive mt-3 p-2 rounded-lg bg-destructive/10 border border-destructive/30">
              {errors.form}
            </p>
          )}

          <Button
            type="submit"
            disabled={loading}
            className="w-full mt-4 gradient-primary text-primary-foreground font-medium text-sm gap-2"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isSignup ? "Sign Up" : "Log In"}
          </Button>

          <p className="text-xs text-center text-muted-foreground mt-4">
            {isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
            <button type="button" onClick={switchMode} className="text-primary hover:underline">
              {isSignup ? "Log In" : "Sign Up"}
            </button>
          </p>
        </form>
      </motion.div>
    </div>
  );
}
