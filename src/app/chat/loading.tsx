import { NexusLoader } from "@/components/ui/NexusLoader";

export default function Loading() {
  return (
    <div className="grid flex-1 place-items-center">
      <NexusLoader label="Membuka percakapan" />
    </div>
  );
}
