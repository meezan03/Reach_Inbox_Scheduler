
export default function LegalFooter() {
  return (
    <footer className="w-full border-t border-slate-800 bg-slate-950 px-5 py-6 text-center">
      <p className="mb-3 text-sm text-slate-400">
        © {new Date().getFullYear()} ReachInbox. All rights reserved.
      </p>

      <nav className="flex flex-wrap justify-center gap-5 text-sm">
        <a
          href="/"
          className="text-slate-300 hover:text-white"
        >
          Home
        </a>

        <a
          href="/privacy-policy/"
          className="text-slate-300 hover:text-white"
        >
          Privacy Policy
        </a>

        <a
          href="/terms/"
          className="text-slate-300 hover:text-white"
        >
          Terms of Service
        </a>

        <a
          href="mailto:faisalmeezan0@gmail.com"
          className="text-slate-300 hover:text-white"
        >
          Contact
        </a>
      </nav>
    </footer>
  );
}
