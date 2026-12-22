# Income year 2027

Read on 2026-12-14. Skatteverket had not yet published "Belopp och procent inkomstår 2027" or
the technical description of the 2027 tax tables on that date. The income tax figures come from
the law text, the ordinance on the skiktgräns and Skatteverket's open data, and the engine
built on them reproduces Skatteverket's published tax table 32 for 2027.

## Entered (in `index.ts`)

- [x] basbelopp.prisbasbelopp
- [x] basbelopp.forhojt_prisbasbelopp
- [x] basbelopp.inkomstbasbelopp
- [x] statslaneranta.november_aret_fore
- [x] isk.schablonintakt.tillagg
- [x] isk.schablonintakt.golv
- [x] isk.skattefri_grundniva
- [x] kapital.skattesats
- [x] kf.skatteunderlag.tillagg
- [x] kf.skatteunderlag.golv
- [x] kf.avkastningsskatt.skattesats
- [x] af.schablonmetoden.procent
- [x] fond.schablonintakt.procent

In `inkomstskatt.ts` (the same ids as for 2026, except the base amounts, which are in
`index.ts`): skiktgräns, statlig skattesats and minimum underlag, the grundavdrag tables and
age, the jobbskatteavdrag tables and age, skattereduktion för förvärvsinkomst, allmän
pensionsavgift, public service-avgift and begravningsavgift.

- [x] tjanstepension.tidigaste_alder, tjanstepension.kortaste_utbetalningstid,
      tjanstepension.kortaste_utbetalningstid_till_slutalder,
      tjanstepension.slutalder_for_kortare_tid

In `lonevaxling.ts`: arbetsgivaravgifter and allmän löneavgift (full rate), särskild löneskatt
på pensionskostnader, avkastningsskatt on pension capital (rate and floor), the intjänandetak,
the pensionsrätt shares and the SGI cap.

## Unverified

- **Jobbskatteavdrag for people born 1960 who work in 2027.** The law text (67 kap. 8 §) gives
  the higher jobbskatteavdrag to those who have reached 66 at the start of the year, and the
  engine follows it. Skatteverket wrote that a proposal to raise the age was pending, and that
  a new tax table column for people born 1960 would be introduced only if it is not enacted.
  The 2027 tax table has that column empty. Check the law again; if the age was raised, change
  `jobbskatteavdrag.senior.alder` and its test.
- The readings listed as unverified for 2026 (lowest income for pensionsavgift, birthdays on
  1 January, the minimum underlag for statlig inkomstskatt) apply to 2027 too.

- **Occupational pension premiums** (`premie` in `../tjanstepensionsavtal.ts`, read
  2026-12-21, see `docs/research/pension-earning-rules-2026-12.md`):
  - Avtalspension SAF-LO for 2027: Fora's page carries no year and the 2027 price list was not
    read. The premium is computed for 2026 only. Read the 2027 list, then add 2027 to `galler`.
  - SAF-LO's upper wage limit for the higher rate: not read. Wages above 30 inkomstbasbelopp
    are not computed for the scheme.
  - AKAP-KR: the age in 32 a § LAS, from which the premium above the threshold falls to the
    lower rate, was not read as a number. The premium is not computed from 65.
  - PA 16: the Kåpan Flex share (0.7 or 1.7 percent depending on birth date) was not
    confirmed, so no premium is stored for either avdelning.
  - ITP 2 and the defined-benefit part of PA 16 avdelning II are not shares of the wage.
- Public service-avgift and allmän pensionsavgift maximum amounts for 2027 as published by
  Skatteverket. Derivable from the law and inkomstbasbeloppet; not stored.
- Balanstal 2027: two government pages disagree (1,472 and 1,1472). Verify against the
  ordinance or Pensionsmyndigheten before use.
- Which birth years have riktålder 67: Pensionsmyndigheten's web page and a search snippet of
  its report differ on the last cohort. Read the report before Phase 3.
- (Resolved 2026-12-15.) A grundnivå deduction that no capital income uses up gives a
  skattereduktion of 30 percent against income tax (inkomstskattelagen 67 kap. 10 § second
  paragraph). Entered and used.
- ISK rounding with no official example (the code follows the wording of the law, and tests
  pin the behaviour): several accounts rounded one by one and then summed; the kapitalunderlag
  not rounded before it is multiplied; the kapitalförsäkring part of the deduction rounded
  down to whole öre. Skatteverket's "Rättslig vägledning" on ISK kontrolluppgifter, linked from
  the ISK page, has not been read and may settle the second point.
- Kapitalförsäkring: what a Swedish insurer charges one policy for avkastningsskatt is set
  by the contract; the engine gives an estimate. Agreements made before 1997 and policies
  transferred during the year are not modelled. Halving an odd number of öre is untested by
  any official example.
- Inkomstskattelagen 42 kap. 37 § points 3 and 4 and 38-41 §§ (assets transferred in,
  kontofrämmande tillgångar): read in fragments only. The ISK code covers cash deposits and
  quarter values only.

Re-check Skatteverket's "Belopp och procent" index when the 2027 page appears.
- Ordinary accounts: how an average omkostnadsbelopp and the schablonintäkt on fund units are
  rounded; the exception in 42 kap. 43 § (which fund holdings carry no schablonintäkt); whether
  the choice between genomsnittsmetoden and schablonmetoden is made per sale or per security.
  Losses on listed shares and equity funds are modelled (offsetting, the 70 percent rule, the
  skattereduktion for a deficit). Losses on funds that hold only Swedish fordringsrätter, which
  are deductible in full, are not.
- The genomsnittlig statslåneränta for 2026, which sets the avkastningsskatt on pension capital
  in 2027: Skatteverket sets it after the year has ended. Not entered; callers must supply the
  rate they assume.
- Pensionsmyndigheten's own monthly salary limit for löneväxling 2027 is not published. The
  engine computes where pension rights start to be lost from the law (see the 2026 README); for
  2027 that gives 58 200 kronor a month. Compare when Pensionsmyndigheten publishes its figure.
- Löneväxling for people on whom the employer does not pay full arbetsgivaravgifter (those who
  had reached 67 at the start of the year; some younger age groups in parts of 2026 and 2027)
  is refused by the engine, not computed.
