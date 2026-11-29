import { NexusLoader } from "@/components/ui/NexusLoader";

export default function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <NexusLoader label="Membuka pengaturan" />
    </div>
  );
}
