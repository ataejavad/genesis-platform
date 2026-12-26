import "../ui.css";

export const metadata = { title: "Payment", robots: { index: false, follow: false } };

// Pay page for a payment request (link from the email, the chat card or the order screen): no login needed.
export default function PayRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
