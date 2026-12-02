import clsx from "clsx";
import {
  Cloud,
  CloudOff,
  LoaderCircle,
  LogOut,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import {
  type SyncStatus,
  sendPasswordReset,
  setNewPassword,
  signIn,
  signOut,
  signUp,
  syncNow,
  useSyncStatus,
} from "../sync/sync";
import { getPrefs } from "../lib/prefs";

/** New passwords need at least this many characters (also set in Supabase → Authentication → Providers → Email). */
const MIN_PASSWORD = 8;

/** Account page: sign in, see sync status, sign out. */
export function SyncCard() {
  const status = useSyncStatus();

  if (!status.configured) {
    return (
      <Card>
        <p className="text-sm text-muted">
          Tasks are saved in this browser. Syncing between devices isn't set up
          for this copy of the app yet.
        </p>
      </Card>
    );
  }
  if (status.recovering) return <NewPasswordForm />;
  if (status.state === "signed-out") return <SignInForm />;
  return <SignedIn status={status} />;
}

function SignedIn({ status }: { status: SyncStatus }) {
  const [confirming, setConfirming] = useState(false);
  const [forget, setForget] = useState(false);
  const { icon, text, tone } = describe(status);

  return (
    <Card>
      <div className="flex items-start gap-3">
        <span
          className={clsx(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            tone === "bad"
              ? "bg-rose-500/10 text-rose-600 dark:text-rose-300"
              : "bg-accent-soft text-accent",
          )}
        >
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{status.email}</p>
          <p
            className={clsx(
              "text-xs",
              tone === "bad"
                ? "text-rose-600 dark:text-rose-300"
                : "text-muted",
            )}
          >
            {text}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void syncNow()}
          disabled={status.state === "syncing"}
          className="flex items-center gap-1.5 rounded-lg bg-sunken px-2.5 py-1.5 text-sm text-muted hover:text-text disabled:opacity-50"
        >
          <RefreshCw
            className={clsx(
              "size-3.5",
              status.state === "syncing" && "animate-spin",
            )}
          />
          Sync now
        </button>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        {confirming ? (
          <div className="flex flex-col gap-3 text-sm">
            <label className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={forget}
                onChange={(e) => setForget(e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--app-accent)]"
              />
              <span>
                <span className="block font-medium">
                  Also remove my tasks from this device
                </span>
                <span className="block text-xs text-muted">
                  For shared or borrowed computers. Everything stays in your
                  account.
                  {forget && status.pending
                    ? ` ${status.pending} changes that haven't synced yet will be lost.`
                    : ""}
                </span>
              </span>
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex-1 text-muted">
                {forget
                  ? "Sign out and clear this device?"
                  : `Sign out? Your tasks stay on this device${status.pending ? `, but ${status.pending} unsynced changes won't upload` : ""}.`}
              </span>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg px-2.5 py-1.5 text-muted hover:bg-sunken"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void signOut(forget)}
                className="rounded-lg bg-rose-500/10 px-2.5 py-1.5 font-medium text-rose-600 dark:text-rose-300"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex items-center gap-1.5 text-sm text-muted hover:text-text"
          >
            <LogOut className="size-3.5" />
            Sign out
          </button>
        )}
      </div>
    </Card>
  );
}

function describe(status: SyncStatus): {
  icon: ReactNode;
  text: string;
  tone: "ok" | "bad";
} {
  switch (status.state) {
    case "syncing":
      return {
        icon: <LoaderCircle className="size-4 animate-spin" />,
        text: "Syncing…",
        tone: "ok",
      };
    case "offline":
      return {
        icon: <CloudOff className="size-4" />,
        text: status.pending
          ? `Offline. ${status.pending} ${status.pending === 1 ? "change" : "changes"} will sync when you're back online.`
          : "Offline. Changes will sync when you're back online.",
        tone: "ok",
      };
    case "error":
      return {
        icon: <TriangleAlert className="size-4" />,
        text: `Couldn't sync: ${status.error}`,
        tone: "bad",
      };
    default:
      return {
        icon: <Cloud className="size-4" />,
        text: status.lastSyncedAt
          ? `Synced ${timeAgo(status.lastSyncedAt)}. Your tasks are on all your devices.`
          : "Connected.",
        tone: "ok",
      };
  }
}

function SignInForm() {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [name, setName] = useState(() => getPrefs().name);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!email.trim()) return setError("Enter your email.");
    if (mode === "signin" && password.length < 6)
      return setError("Enter your password.");
    if (mode === "signup" && password.length < MIN_PASSWORD)
      return setError(
        `Use a password with at least ${MIN_PASSWORD} characters.`,
      );
    setBusy(true);
    try {
      if (mode === "signin") await signIn(email.trim(), password);
      else if (mode === "signup") {
        const needsConfirm = await signUp(email.trim(), password, name);
        if (needsConfirm) {
          setNotice(
            "Almost there. Check your email for a confirmation link, then sign in here.",
          );
          setMode("signin");
        }
      } else {
        await sendPasswordReset(email.trim());
        setNotice("Check your email for a link to set a new password.");
        setMode("signin");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <p className="mb-4 text-sm text-muted">
        {mode === "signup"
          ? "Create an account to keep your tasks in sync on your phone and computer. Tasks already on this device come with you."
          : mode === "reset"
            ? "Enter your email and we'll send a link to set a new password."
            : "Sign in to sync your tasks between your phone and computer."}
      </p>
      <form onSubmit={submit} className="flex flex-col gap-2.5">
        {mode === "signup" && (
          <Field
            label="Your name (optional)"
            type="text"
            value={name}
            onChange={setName}
            autoComplete="given-name"
          />
        )}
        <Field
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
        />
        {mode !== "reset" && (
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
          />
        )}
        {error && (
          <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p>
        )}
        {notice && (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-sm">
            {notice}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="mt-1 flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-text disabled:opacity-60"
        >
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          {mode === "signup"
            ? "Create account"
            : mode === "reset"
              ? "Send reset link"
              : "Sign in"}
        </button>
      </form>
      <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signup" ? "signin" : "signup");
            setError(null);
          }}
          className="text-accent hover:underline"
        >
          {mode === "signup"
            ? "I already have an account"
            : "Create an account"}
        </button>
        {mode === "signin" && (
          <button
            type="button"
            onClick={() => setMode("reset")}
            className="text-muted hover:text-text"
          >
            Forgot password?
          </button>
        )}
        {mode === "reset" && (
          <button
            type="button"
            onClick={() => setMode("signin")}
            className="text-muted hover:text-text"
          >
            Back to sign in
          </button>
        )}
      </div>
    </Card>
  );
}

function NewPasswordForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <Card>
      <p className="mb-4 text-sm font-medium">Set a new password</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (password.length < MIN_PASSWORD)
            return setError(
              `Use a password with at least ${MIN_PASSWORD} characters.`,
            );
          setBusy(true);
          try {
            await setNewPassword(password);
          } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
          } finally {
            setBusy(false);
          }
        }}
        className="flex flex-col gap-2.5"
      >
        <Field
          label="New password"
          type="password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
        />
        {error && (
          <p className="text-sm text-rose-600 dark:text-rose-300">{error}</p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-text disabled:opacity-60"
        >
          Save password
        </button>
      </form>
    </Card>
  );
}

function Field({
  label,
  type,
  value,
  onChange,
  autoComplete,
}: {
  label: string;
  type: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className="rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent focus:ring-4 focus:ring-accent/15 dark:bg-sunken"
      />
    </label>
  );
}

function Card({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 dark:bg-surface/70">
      {children}
    </div>
  );
}

function timeAgo(iso: string): string {
  const seconds = Math.round((Date.now() - Date.parse(iso)) / 1000);
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
