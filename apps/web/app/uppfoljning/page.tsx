import type { Metadata } from "next";
import { Uppfoljning } from "@/components/Uppfoljning";

export const metadata: Metadata = {
  title: "Uppföljning: ditt sparande mot din plan",
  description:
    "Stäm av ditt sparande mot din plan och se hur året då du kan sluta arbeta flyttar sig.",
};

export default function Page() {
  return (
    <>
      <h1>Är du på väg dit du tänkte?</h1>
      <p className="lead">
        Stäm av ditt sparande mot din plan och se hur året då du kan sluta arbeta flyttar sig.
      </p>
      <Uppfoljning />
    </>
  );
}
