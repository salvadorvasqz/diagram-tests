import FlowDiagram from "./components/flow/FlowDiagram";

export default function Home() {
  return (
    <main className="h-screen w-screen overflow-hidden bg-[radial-gradient(90%_90%_at_50%_0%,#1b1030_0%,#06060a_100%)]">
      <FlowDiagram />
    </main>
  );
}
