import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="glass grid max-w-md gap-4 p-8 text-center">
        <h1 className="text-2xl font-bold">Halaman tidak ditemukan</h1>
        <p className="text-mist">Tautannya salah atau percakapannya sudah dihapus.</p>
        <Link href="/chat" className="btn btn-primary">Buka chat</Link>
      </div>
    </main>
  );
}
