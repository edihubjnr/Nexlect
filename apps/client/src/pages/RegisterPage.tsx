function RegisterPage() {
  return (
    <main className="flex flex-col min-h-screen items-center justify-center px-6">
      <h1 className="text-2xl font-semibold">Join the Nexlect community</h1>
      <button onClick={() => window.history.back()} className="mt-4 rounded bg-secondary px-4 py-2 text-white hover:bg-primary/30 cursor-pointer transition-colors">
        Go back
      </button>
    </main>
  );
}

export default RegisterPage;
 