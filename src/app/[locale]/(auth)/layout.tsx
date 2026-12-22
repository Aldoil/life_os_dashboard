export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-surface p-8 shadow-xl shadow-black/20">
        {children}
      </div>
    </main>
  );
}
