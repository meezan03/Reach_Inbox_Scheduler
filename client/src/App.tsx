
import {
  useEffect,
  useState,
  type FormEvent,
  type ChangeEvent,
} from "react";
import axios from "axios";
import { GoogleLogin, type CredentialResponse } from "@react-oauth/google";
import {
  Mail,
  Send,
  CalendarClock,
  LogOut,
  Plus,
  RefreshCw,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
} from "lucide-react";

import LegalFooter from "./components/LegalFooter";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

interface Email {
  id: string;
  recipient: string;
  subject: string;
  body: string;
  status: string;
  scheduledAt: string;
  sentAt?: string;
}

function App() {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("reachinbox_user");
    return saved ? JSON.parse(saved) : null;
  });

  const [token, setToken] = useState(
    () => localStorage.getItem("reachinbox_token") || ""
  );

  const [emails, setEmails] = useState<Email[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState("ALL");

  // Gmail connection states
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailEmail, setGmailEmail] = useState("");
  const [gmailLoading, setGmailLoading] = useState(false);

  // Slack connection states
  const [slackConnected, setSlackConnected] = useState(false);
  const [slackTeamName, setSlackTeamName] = useState("");
  const [slackLoading, setSlackLoading] = useState(false);

  // Elasticsearch search states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Email[] | null>(null);
  const [searching, setSearching] = useState(false);

  // Compose email states
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");

  const api = axios.create({
    baseURL: API,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  // Check Gmail connection for the logged-in user
  async function fetchGmailStatus() {
    try {
      const response = await api.get("/api/gmail/status");

      setGmailConnected(response.data.connected);
      setGmailEmail(response.data.connection?.email || "");
    } catch (error) {
      console.error("Failed to check Gmail status:", error);
      setGmailConnected(false);
      setGmailEmail("");
    }
  }

  // Start individual Gmail authorization
  async function connectGmail() {
    try {
      setGmailLoading(true);
      setMessage("");

      const response = await api.post("/api/gmail/connect");

      if (response.data?.authorizationUrl) {
        window.location.href = response.data.authorizationUrl;
      } else {
        throw new Error("Authorization URL was not returned.");
      }
    } catch (error: any) {
      console.error("Gmail connection failed:", error);

      setMessage(
        error.response?.data?.message ||
          "Unable to start Gmail connection."
      );
      setGmailLoading(false);
    }
  }

  // Check Slack connection
  async function fetchSlackStatus() {
    try {
      const response = await api.get("/api/slack/status");

      setSlackConnected(response.data.connected);
      setSlackTeamName(response.data.data?.teamName || "");
    } catch (error) {
      console.error("Failed to fetch Slack status:", error);
      setSlackConnected(false);
      setSlackTeamName("");
    }
  }

  // Start Slack authorization
  async function connectSlack() {
    try {
      setSlackLoading(true);
      setMessage("");

      const response = await api.get("/api/slack/connect");

      if (response.data?.authorizationUrl) {
        window.location.href = response.data.authorizationUrl;
      } else {
        throw new Error("Slack authorization URL was not returned.");
      }
    } catch (error: any) {
      setMessage(
        error.response?.data?.message || "Could not connect Slack."
      );
      setSlackLoading(false);
    }
  }

  // Disconnect Slack
  async function disconnectSlack() {
    try {
      setSlackLoading(true);
      setMessage("");

      await api.delete("/api/slack/disconnect");

      setSlackConnected(false);
      setSlackTeamName("");
      setMessage("Slack workspace disconnected successfully.");
    } catch (error: any) {
      setMessage(
        error.response?.data?.message || "Could not disconnect Slack."
      );
    } finally {
      setSlackLoading(false);
    }
  }

  // Fetch all emails from backend
  async function fetchEmails(showLoader = false) {
    try {
      setRefreshing(true);

      if (showLoader) {
        setLoading(true);
      }

      const response = await api.get("/api/emails");

      if (response.data?.success && Array.isArray(response.data.data)) {
        setEmails(response.data.data);
        setMessage("");
      } else {
        throw new Error("Invalid response from server");
      }
    } catch (error) {
      console.error("Failed to refresh emails:", error);
      setMessage("Unable to load emails. Please check your backend.");
    } finally {
      setRefreshing(false);

      if (showLoader) {
        setLoading(false);
      }
    }
  }

  // Initial email and integration loading
  useEffect(() => {
    if (token && user) {
      fetchEmails(true);
      fetchGmailStatus();
      fetchSlackStatus();
    }
  }, [token, user]);

  // Handle Slack OAuth callback
  useEffect(() => {
    const url = new URL(window.location.href);
    const slackResult = url.searchParams.get("slack");

    if (slackResult === "connected") {
      setMessage("Slack workspace connected successfully!");

      if (token && user) {
        fetchSlackStatus();
      }
    } else if (slackResult === "error") {
      setMessage("Slack connection failed. Please try again.");
    }

    if (slackResult) {
      url.searchParams.delete("slack");
      window.history.replaceState({}, document.title, url.toString());
    }
  }, []);

  // Elasticsearch live search with debounce
  useEffect(() => {
    const query = searchQuery.trim();

    if (!query) {
      setSearchResults(null);
      setSearching(false);
      return;
    }

    const controller = new AbortController();

    const timeout = window.setTimeout(async () => {
      try {
        setSearching(true);

        const response = await axios.get(`${API}/api/emails/search`, {
          params: { q: query },
          headers: token
            ? { Authorization: `Bearer ${token}` }
            : {},
          signal: controller.signal,
        });

        if (
          response.data?.success &&
          Array.isArray(response.data.data)
        ) {
          const results: Email[] = response.data.data.map(
            (email: any) => ({
              ...email,
              id: email.emailId || email.id,
            })
          );

          setSearchResults(results);
        } else {
          setSearchResults([]);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Email search failed:", error);
          setSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [searchQuery, token]);

  // Google authentication
  async function handleGoogleSuccess(response: CredentialResponse) {
    try {
      if (!response.credential) {
        setMessage("Google login did not return a credential.");
        return;
      }

      const result = await axios.post(`${API}/api/auth/google`, {
        credential: response.credential,
      });

      const {
        token: jwtToken,
        user: loggedInUser,
      } = result.data.data;

      localStorage.setItem("reachinbox_token", jwtToken);
      localStorage.setItem(
        "reachinbox_user",
        JSON.stringify(loggedInUser)
      );

      // Reset previous account's integration states
      setGmailConnected(false);
      setGmailEmail("");
      setGmailLoading(false);

      setSlackConnected(false);
      setSlackTeamName("");
      setSlackLoading(false);

      // Set the newly authenticated user
      setToken(jwtToken);
      setUser(loggedInUser);
      setMessage("");
    } catch (error) {
      console.error(error);
      setMessage("Google login failed. Please try again.");
    }
  }

  // Logout
  function logout() {
    localStorage.removeItem("reachinbox_token");
    localStorage.removeItem("reachinbox_user");

    setToken("");
    setUser(null);

    // Clear emails and search
    setEmails([]);
    setSearchQuery("");
    setSearchResults(null);

    // Clear Gmail connection state
    setGmailConnected(false);
    setGmailEmail("");
    setGmailLoading(false);

    // Clear Slack connection state
    setSlackConnected(false);
    setSlackTeamName("");
    setSlackLoading(false);

    // Clear compose form
    setRecipient("");
    setSubject("");
    setBody("");
    setScheduledAt("");

    setMessage("");
  }

  // Schedule emails
  async function scheduleEmails(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const recipients = recipient
      .split(/[\n,;]+/)
      .map((email) => email.trim())
      .filter(Boolean);

    if (
      !recipients.length ||
      !subject.trim() ||
      !body.trim() ||
      !scheduledAt
    ) {
      setMessage("Please complete all fields.");
      return;
    }

    if (new Date(scheduledAt) <= new Date()) {
      setMessage("Please select a future date and time.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      for (const email of recipients) {
        await api.post("/api/emails", {
          recipient: email,
          subject,
          body,
          scheduledAt: new Date(scheduledAt).toISOString(),
        });
      }

      setMessage(
        `${recipients.length} email(s) scheduled successfully!`
      );

      setRecipient("");
      setSubject("");
      setBody("");
      setScheduledAt("");

      // Refresh email list and clear old search results
      setSearchQuery("");
      setSearchResults(null);

      await fetchEmails();
    } catch (error: any) {
      setMessage(
        error.response?.data?.message ||
          "Unable to schedule emails."
      );
    } finally {
      setLoading(false);
    }
  }

  // CSV upload
  function uploadCSV(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
      const text = String(reader.result || "");

      const found =
        text.match(
          /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
        ) || [];

      setRecipient((previous) =>
        [
          ...new Set([
            ...previous.split(/[\n,;]+/),
            ...found,
          ]
            .map((x) => x.trim())
            .filter(Boolean)),
        ].join("\n")
      );

      setMessage(`${found.length} email address(es) imported.`);
    };

    reader.readAsText(file);
    event.target.value = "";
  }

  // Dashboard statistics (always based on all emails)
  const scheduled = emails.filter(
    (e) => e.status === "SCHEDULED"
  );

  const sent = emails.filter(
    (e) => e.status === "SENT"
  );

  const failed = emails.filter(
    (e) => e.status === "FAILED"
  );

  // Use Elasticsearch results when searching
  const sourceEmails = searchResults ?? emails;

  // Apply status tabs to current email source
  const visibleEmails =
    tab === "ALL"
      ? sourceEmails
      : tab === "SCHEDULED"
        ? sourceEmails.filter((e) => e.status === "SCHEDULED")
        : tab === "SENT"
          ? sourceEmails.filter((e) => e.status === "SENT")
          : sourceEmails.filter((e) => e.status === "FAILED");

  // Login screen
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col">
        <main className="flex flex-1 items-center justify-center px-5">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center shadow-2xl">
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600">
              <Mail size={28} />
            </div>

            <h1 className="text-3xl font-bold">
              ReachInbox
            </h1>

            <p className="mt-3 mb-8 text-slate-400">
              Schedule and manage your emails effortlessly.
            </p>

            <div className="flex justify-center">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setMessage("Google login failed.")}
                theme="filled_blue"
                shape="rectangular"
                text="signin_with"
              />
            </div>

            {message && (
              <p className="mt-5 text-sm text-red-400">
                {message}
              </p>
            )}

            <p className="mt-8 text-xs text-slate-500">
              Secure Google authentication
            </p>
          </div>
        </main>

        <LegalFooter />
      </div>
    );
  }

  // Main dashboard
  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-600 p-2">
              <Mail />
            </div>

            <span className="text-xl font-bold">ReachInbox</span>
          </div>

          <div className="flex items-center gap-3">
            {user.avatar && (
              <img src={user.avatar} alt="" className="h-9 w-9 rounded-full" />
            )}

            <div className="hidden sm:block">
              <p className="text-sm font-medium">{user.name}</p>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>

            <button
              onClick={logout}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
              title="Logout"
            >
              <LogOut size={19} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-5 py-8">
        {/* Dashboard heading */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="mt-1 text-slate-400">Manage your email campaigns.</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Gmail connection status */}
            <div className="rounded-lg border border-slate-700 px-4 py-2 text-sm">
              {gmailConnected ? (
                <span className="text-green-400">
                  Gmail connected: {gmailEmail}
                </span>
              ) : (
                <span className="text-amber-400">Gmail not connected</span>
              )}
            </div>

            {/* Slack integration */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-sm">
              <div>
                <h3 className="font-semibold text-white">
                  Slack Integration
                </h3>

                <p className="text-sm text-slate-400">
                  {slackConnected
                    ? `Connected to ${slackTeamName || "Slack workspace"}`
                    : "Connect Slack to receive notifications."}
                </p>

                <span
                  className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                    slackConnected
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-600"
                  }`}
                >
                  {slackConnected ? "Connected" : "Not connected"}
                </span>
              </div>

              {slackConnected ? (
                <button
                  onClick={disconnectSlack}
                  disabled={slackLoading}
                  className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  {slackLoading ? "Please wait..." : "Disconnect Slack"}
                </button>
              ) : (
                <button
                  onClick={connectSlack}
                  disabled={slackLoading}
                  className="rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 disabled:opacity-50"
                >
                  {slackLoading ? "Connecting..." : "Connect Slack"}
                </button>
              )}
            </div>

            {/* Connect Gmail button */}
            {!gmailConnected && (
              <button
                onClick={connectGmail}
                disabled={gmailLoading}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {gmailLoading ? "Connecting..." : "Connect Gmail"}
              </button>
            )}

            {/* Refresh button */}
            <button
              onClick={() => fetchEmails()}
              disabled={refreshing}
              className="flex items-center gap-2 rounded-lg border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={16}
                className={refreshing ? "animate-spin" : ""}
              />

              {refreshing ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        </div>

        {/* Statistics */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              label: "Total Emails",
              value: emails.length,
              icon: Mail,
            },
            {
              label: "Scheduled",
              value: scheduled.length,
              icon: CalendarClock,
            },
            {
              label: "Sent",
              value: sent.length,
              icon: CheckCircle2,
            },
            {
              label: "Failed",
              value: failed.length,
              icon: AlertCircle,
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-800 bg-slate-900 p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">{item.label}</p>
                <item.icon className="text-blue-400" size={20} />
              </div>

              <p className="mt-3 text-3xl font-bold">{item.value}</p>
            </div>
          ))}
        </section>

        {/* Compose and Email Activity */}
        <section className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
          {/* Compose Email */}
          <form
            onSubmit={scheduleEmails}
            className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5"
          >
            <div className="flex items-center gap-2">
              <Plus className="text-blue-400" />
              <h2 className="text-xl font-semibold">Compose Email</h2>
            </div>

            <label className="block text-sm text-slate-300">
              Recipients
              <textarea
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="Enter email addresses (one per line or comma-separated)"
                rows={3}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 outline-none focus:border-blue-500"
              />
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800">
              <Mail size={16} />
              Upload CSV
              <input
                type="file"
                accept=".csv,.txt"
                onChange={uploadCSV}
                className="hidden"
              />
            </label>

            <label className="block text-sm text-slate-300">
              Subject
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Email subject"
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block text-sm text-slate-300">
              Message
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your email..."
                rows={5}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 outline-none focus:border-blue-500"
              />
            </label>

            <label className="block text-sm text-slate-300">
              Schedule date and time
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-3 outline-none focus:border-blue-500"
              />
            </label>

            <button
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold hover:bg-blue-500 disabled:opacity-50"
            >
              <Send size={17} />
              {loading ? "Processing..." : "Schedule Email"}
            </button>

            {message && <p className="text-sm text-blue-300">{message}</p>}
          </form>

          {/* Email Activity */}
          <section className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Email Activity</h2>

              <div className="flex flex-wrap gap-2">
                {["ALL", "SCHEDULED", "SENT", "FAILED"].map((value) => (
                  <button
                    key={value}
                    onClick={() => setTab(value)}
                    className={`rounded-lg px-3 py-2 text-xs ${
                      tab === value
                        ? "bg-blue-600 text-white"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>

            {/* Elasticsearch Search Bar */}
            <div className="relative mb-5">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by recipient, subject or message..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500"
              />
            </div>

            {searching && (
              <p className="mb-3 text-xs text-blue-400">Searching emails...</p>
            )}

            {/* Loading State */}
            {(loading && emails.length === 0) ||
            (searching && searchResults === null) ? (
              <p className="py-10 text-center text-slate-400">
                Loading emails...
              </p>
            ) : visibleEmails.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <Clock className="mx-auto mb-3" size={30} />

                {searchQuery.trim()
                  ? "No matching emails found."
                  : "No emails found."}
              </div>
            ) : (
              /* Email Results */
              <div className="space-y-3">
                {visibleEmails.map((email) => (
                  <div
                    key={email.id}
                    className="rounded-lg border border-slate-800 bg-slate-950 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{email.subject}</p>

                        <p className="mt-1 truncate text-sm text-slate-400">
                          {email.recipient}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-2 py-1 text-xs ${
                          email.status === "SENT"
                            ? "bg-green-500/15 text-green-400"
                            : email.status === "FAILED"
                              ? "bg-red-500/15 text-red-400"
                              : "bg-blue-500/15 text-blue-400"
                        }`}
                      >
                        {email.status}
                      </span>
                    </div>

                    <p className="mt-3 text-xs text-slate-500">
                      Scheduled: {new Date(email.scheduledAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </section>
      </main>

      <LegalFooter />
    </div>
  );
}

export default App;
