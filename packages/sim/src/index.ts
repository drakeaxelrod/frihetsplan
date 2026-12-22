/**
 * Projections built on @frihetsplan/rules. Pure and deterministic: any randomness comes from a
 * seeded generator passed in (Phase 4). See docs/architecture.md.
 */
export * from "./projektion";
export {
  projiceraHushall,
  tidigasteSlutaJobbaAr,
  type Handelse,
  type Utgiftsandring,
  type Hushall,
  type Hushallsar,
  type Hushallsprojektion,
  type Person,
  type PersonAr,
} from "./hushall";
export * from "./uttagstid";
export * from "./lonevaxling";
export * from "./historik";
export { AKTIEAVKASTNING_SVERIGE } from "../data/aktieavkastning";
export * from "./deltid";
