import "./globals.css";
import { Insights } from "./insights";

export const metadata = {
  title: "La Silla — el ranking presidencial que se compra",
  description:
    "Impulsa a un presidente de México. Cada peso cuenta y el total define el ranking.",
  themeColor: "#f7f4ed",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" style={{ colorScheme: "light" }}>
      <body>
        {children}
        <Insights />
      </body>
    </html>
  );
}
