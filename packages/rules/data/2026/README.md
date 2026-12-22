# Income year 2026

Read on 2026-12-14. Complete for what the engine computes today: income tax on wages and
pension, ISK, kapitalförsäkring and ordinary accounts.

## Entered

In `inkomstskatt.ts`:

- [x] basbelopp.prisbasbelopp, basbelopp.forhojt_prisbasbelopp, basbelopp.inkomstbasbelopp
- [x] inkomstskatt.skiktgrans, inkomstskatt.statlig_skattesats,
      inkomstskatt.statlig_minsta_underlag
- [x] grundavdrag.granser, grundavdrag.prisbasbelopp, grundavdrag.procent
- [x] grundavdrag.forhojt.alder, grundavdrag.forhojt.granser,
      grundavdrag.forhojt.prisbasbelopp, grundavdrag.forhojt.procent
- [x] jobbskatteavdrag.granser, jobbskatteavdrag.prisbasbelopp, jobbskatteavdrag.procent
- [x] jobbskatteavdrag.senior.alder, jobbskatteavdrag.senior.granser,
      jobbskatteavdrag.senior.prisbasbelopp, jobbskatteavdrag.senior.procent
- [x] skattereduktion_forvarvsinkomst.granser, .procent, .hogst
- [x] pensionsavgift.procent, pensionsavgift.tak_inkomstbasbelopp,
      pensionsavgift.lagsta_inkomst_procent_av_prisbasbelopp
- [x] pensionsavgift.fodda_senast_utan_avgift
- [x] public_service.alder, public_service.procent, public_service.tak_inkomstbasbelopp
- [x] begravningsavgift.procent

In `index.ts`:

- [x] statslaneranta.november_aret_fore
- [x] isk.schablonintakt.tillagg, isk.schablonintakt.golv, isk.skattefri_grundniva
- [x] kapital.skattesats
- [x] kf.skatteunderlag.tillagg, kf.skatteunderlag.golv, kf.avkastningsskatt.skattesats
- [x] af.schablonmetoden.procent, fond.schablonintakt.procent

- [x] tjanstepension.tidigaste_alder, tjanstepension.kortaste_utbetalningstid,
      tjanstepension.kortaste_utbetalningstid_till_slutalder,
      tjanstepension.slutalder_for_kortare_tid

In `lonevaxling.ts`: arbetsgivaravgifter and allmän löneavgift (full rate), särskild löneskatt
på pensionskostnader, avkastningsskatt on pension capital (rate and floor), the intjänandetak,
the pensionsrätt shares and the SGI cap, and the genomsnittlig statslåneränta for the year
before.

## Unverified

- The law tables for grundavdrag and jobbskatteavdrag were read from the consolidated text on
  data.riksdagen.se. The engine built from them reproduces Skatteverket's published grundavdrag
  tables and tax table 32 for 2026 in full, which is the check that the tables were read right.
- Socialförsäkringsbalken 59 kap., which lists exactly which income counts as arbetsinkomst for
  the jobbskatteavdrag, has not been read. The engine treats wages as arbetsinkomst and pension
  as not.
- Public service-avgift: Skatteverket's page gives the income where the highest fee is reached
  as 118 400 kronor in the text and 118 428 kronor in its example. The engine follows the law
  (1,42 inkomstbasbelopp), which gives the same fee in both readings.
- Ordinary accounts: how an average omkostnadsbelopp and the schablonintäkt on fund units are
  rounded; the exception in 42 kap. 43 § (which fund holdings carry no schablonintäkt); whether
  the choice between genomsnittsmetoden and schablonmetoden is made per sale or per security.
  Losses on listed shares and equity funds are modelled (offsetting, the 70 percent rule, the
  skattereduktion for a deficit). Losses on funds that hold only Swedish fordringsrätter, which
  are deductible in full, are not.
- Allmän pensionsavgift, lowest income: the engine tests the limit (42,3 % of prisbasbeloppet)
  against the income rounded down to hundreds. If the unrounded income is what counts, wages
  of 25 042 to 25 099 kronor would carry a fee of 1 700 kronor that the engine does not charge.
  Neither the law nor SKV 433 settles it.
- Age limits say "vid beskattningsårets ingång har fyllt". The engine decides by birth year
  alone, so a person born on 1 January is treated like everyone else born that year. If such a
  person counts as having reached the age at the start of the year, they move one year earlier
  into the higher grundavdrag. Skatteverket's rättsliga vägledning could not be opened.
- The minimum underlag for statlig inkomstskatt (65 kap. 2 §) is applied to the part above the
  skiktgräns, as SKV 433 reads it and as the tax tables show. The other reading differs by at
  most 20 kronor.
- The percentage rows of the tax tables (above 80 000 kronor a month) are not used as tests;
  SKV 433 does not state how they are rounded.
- (Resolved 2026-12-15.) Salary limit for full pension rights: Pensionsmyndigheten states
  672 600 kronor a year (56 050 a month), Skatteverket 673 038 kronor. Both are right about
  different things. 673 038 is where the allmän pensionsavgift stops (8,07 inkomstbasbelopp).
  672 600 is the salary whose pensionsgrundande inkomst, after the avgift rounded to hundreds,
  reaches the cap of 7,5 inkomstbasbelopp. The engine computes the pensionsgrundande inkomst
  and reproduces 56 050; a test pins it.
