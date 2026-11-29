"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="glass grid max-w-md gap-4 p-8 text-center">
        <h1 className="text-2xl font-bold">Halaman gagal dimuat</h1>
        <p className="text-mist">Biasanya karena database sedang bangun dari mode tidur atau konfigurasi belum lengkap. Coba lagi dalam beberapa detik.</p>
        <button type="button" className="btn btn-primary" onClick={reset}>Coba lagi</button>
      </div>
    </main>
  );
}
