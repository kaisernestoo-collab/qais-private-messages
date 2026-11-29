"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: 24 }}>
        <h1 style={{ fontSize: 18 }}>ERNESTO CHAT hit an error</h1>
        <pre style={{ whiteSpace: "pre-wrap", background: "#f5f5f5", padding: 12, borderRadius: 8, fontSize: 12 }}>
          {error.name}: {error.message}
          {error.digest ? `\nDigest: ${error.digest}` : ""}
        </pre>
        <button onClick={reset} style={{ padding: "8px 16px" }}>Try again</button>
      </body>
    </html>
  );
}
