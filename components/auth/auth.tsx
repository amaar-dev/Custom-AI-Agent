"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";

export default function AuthSection() {
  const { user, loading, signIn, signUp, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="px-3 py-2 text-xs text-zinc-500 dark:text-zinc-400">
        Loading...
      </div>
    );
  }

  if (user) {
    return (
      <div className="px-3 py-2 space-y-2">
        <div className="text-xs text-zinc-600 dark:text-zinc-300 truncate">
          {user.email ?? user.id}
        </div>
        <button
          type="button"
          onClick={signOut}
          className="w-full rounded-lg border border-black/10 dark:border-white/10 px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent dark:hover:bg-[#303030]"
        >
          Sign Out
        </button>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const result =
      mode === "signin"
        ? await signIn(email, password)
        : await signUp(email, password);

    if (result.error) {
      setError(result.error.message);
    }
    setSubmitting(false);
  }

  return (
    <form onSubmit={handleSubmit} className="px-3 py-2 space-y-2">
      <div className="text-xs font-medium text-zinc-700 dark:text-zinc-200">
        {mode === "signin" ? "Sign In" : "Sign Up"}
      </div>
      {error && (
        <div className="text-xs text-red-600 dark:text-red-400 break-all">
          {error}
        </div>
      )}
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Email"
        required
        className="h-8 w-full rounded-lg border border-black/10 dark:border-white/10 bg-white px-2 text-xs dark:bg-[#303030] dark:text-white outline-none"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
        minLength={6}
        required
        className="h-8 w-full rounded-lg border border-black/10 dark:border-white/10 bg-white px-2 text-xs dark:bg-[#303030] dark:text-white outline-none"
      />
      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-lg bg-black text-white px-3 py-1.5 text-xs font-medium disabled:opacity-50 dark:bg-white dark:text-black"
      >
        {submitting ? "Please wait..." : mode === "signin" ? "Sign In" : "Sign Up"}
      </button>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError(null);
        }}
        className="w-full text-xs text-blue-600 dark:text-blue-400"
      >
        {mode === "signin"
          ? "Need an account? Sign Up"
          : "Have an account? Sign In"}
      </button>
    </form>
  );
}
