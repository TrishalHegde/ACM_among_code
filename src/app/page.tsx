import Link from "next/link";

export default function Home() {
  return (
    <main className="space-bg flex min-h-screen flex-col items-center justify-center gap-10 p-8">
      <div className="animate-fade-in text-center relative">
        <div className="hud-panel glow-cyan p-8 sm:p-12">
          <p className="section-label mb-4 tracking-[0.3em] text-xs text-[var(--text-secondary)]">
            {"[ "}
            FINAL ROUND GAME MANAGEMENT PLATFORM
            {" ]"}
          </p>
          <h1 className="font-display text-6xl sm:text-7xl md:text-8xl font-bold tracking-tight mb-2">
            <span className="text-[var(--accent-red)]">AMONG</span>{" "}
            <span className="text-[var(--accent-cyan)]">CODE</span>
          </h1>
          <p className="font-display text-lg sm:text-xl tracking-[0.2em] text-[var(--text-secondary)] mt-3">
            THE FOUR STATIONS
          </p>
          <div className="mt-6 flex items-center justify-center gap-2">
            <span className="status-dot status-dot-online" />
            <span className="font-mono text-xs tracking-wider text-[var(--accent-green)]">
              SYSTEM ONLINE
            </span>
          </div>
        </div>
      </div>

      <div className="animate-slide-up grid grid-cols-1 sm:grid-cols-3 gap-5 w-full max-w-3xl">
        <Link
          href="/participant/login"
          className="station-card group text-center"
        >
          <div className="flex flex-col items-center gap-3 py-4">
            <div className="text-4xl transition-transform duration-300 group-hover:scale-110">
              <span className="glow-cyan">&#9670;</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-[var(--accent-cyan)] group-hover:text-[var(--text-primary)] transition-colors">
              PLAYER
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Join as a finalist
            </p>
            <span className="badge-crewmate mt-1">CREW MEMBER</span>
          </div>
        </Link>

        <Link
          href="/admin/login"
          className="station-card group text-center"
        >
          <div className="flex flex-col items-center gap-3 py-4">
            <div className="text-4xl transition-transform duration-300 group-hover:scale-110">
              <span className="glow-red">&#9679;</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-[var(--accent-red)] group-hover:text-[var(--text-primary)] transition-colors">
              MISSION CONTROL
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Admin dashboard
            </p>
            <span className="badge-imposter mt-1">COMMANDER</span>
          </div>
        </Link>

        <Link
          href="/station-master/login"
          className="station-card group text-center"
        >
          <div className="flex flex-col items-center gap-3 py-4">
            <div className="text-4xl transition-transform duration-300 group-hover:scale-110">
              <span className="text-[var(--accent-green)]">&#9651;</span>
            </div>
            <h2 className="font-display text-lg font-semibold text-[var(--accent-green)] group-hover:text-[var(--text-primary)] transition-colors">
              STATION MASTER
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Station control
            </p>
            <span className="badge-crewmate mt-1">OPERATOR</span>
          </div>
        </Link>
      </div>

      <div className="animate-fade-in text-center">
        <p className="font-mono text-xs tracking-[0.15em] text-[var(--text-muted)]">
          12 CREW &nbsp;&#x2022;&nbsp; 4 STATIONS &nbsp;&#x2022;&nbsp; 2 IMPOSTERS &nbsp;&#x2022;&nbsp; 1 MISSION
        </p>
      </div>
    </main>
  );
}
