import { MonitorPlay } from 'lucide-react';

interface GamePanelProps {
  onLaunchGame?: () => void;
}

export function GamePanel({ onLaunchGame }: GamePanelProps) {
  return (
    <div className="mx-auto max-w-[680px]">
      <h2
        id="panel-title-game"
        className="font-serif text-4xl font-medium tracking-tight text-[#17122b] sm:text-5xl"
      >
        The Mothee Files
      </h2>
      <p className="mt-4 max-w-[54ch] text-[17px] leading-[1.7] text-[#2a1f4a] sm:text-[18px]">
        Step into the Tiruchengode bedroom workstation, power up the laptop, and
        investigate 10 hands-on ethical cybersecurity tasks inside the Kali
        environment.
      </p>
      {onLaunchGame && (
        <button
          type="button"
          onClick={onLaunchGame}
          className="mt-6 inline-flex min-h-[46px] cursor-pointer items-center gap-2 rounded-md bg-[#17122b] px-5 py-2.5 text-sm font-medium text-[#f4ead8] hover:bg-[#2a1f4a]"
        >
          <MonitorPlay className="h-4 w-4 text-[#f08a4b]" />
          <span>Enter Bedroom Workstation</span>
        </button>
      )}
    </div>
  );
}
