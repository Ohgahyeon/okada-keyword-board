import { KeywordBoard } from "@/components/keyword-board";

export default function HomePage() {
  return (
    <main className="relative flex-1 overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,#ecfdf5,transparent_38%),linear-gradient(180deg,#f7fbf8_0%,#eef3f0_100%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgba(6,78,59,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(6,78,59,0.05)_1px,transparent_1px)] [background-size:42px_42px]" />
      <div className="relative">
        <KeywordBoard />
      </div>
    </main>
  );
}
