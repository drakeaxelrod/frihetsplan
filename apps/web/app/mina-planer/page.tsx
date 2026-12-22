import type { Metadata } from "next";
import { MinaPlaner } from "@/components/MinaPlaner";

export const metadata: Metadata = {
  title: "Mina planer",
  description:
    "Planerna du har sparat i den här webbläsaren. Hämta dem som en fil, läs in dem igen eller ta bort dem.",
};

export default function Page() {
  return (
    <article className="prose wide-table">
      <h1>Mina planer</h1>
      <MinaPlaner />
    </article>
  );
}
