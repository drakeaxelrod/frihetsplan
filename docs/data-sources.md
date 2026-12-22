# Official data sources

Which official sources can be read by a program, checked on 2026-12-14. Every endpoint below
answered on that date without a key or registration. How they are used: ADR 0006.

| Source | What | Access | Licence or terms |
| --- | --- | --- | --- |
| Riksgälden | Statslåneräntan, weekly, since 1986 | CSV file: `https://www.riksgalden.se/globalassets/dokument_sve/statslaneranta/statslanerantor.csv` (semicolon, decimal comma, newest first; dates can repeat) | Not stated |
| SCB, PxWebApi v2 | Prisbasbelopp (table TAB598), förhöjt prisbasbelopp (TAB597), municipal tax rates per kommun (TAB2017), begravningsavgift and kyrkoavgift per län (TAB741) | `https://statistikdatabasen.scb.se/api/v2/`; JSON-stat2 or CSV. `ContentsCode` must be selected. The old v1 API is being switched off around the turn of 2026/2027 | CC0, "Källa: SCB" |
| Skatteverket, open data | Tax rates per kommun and församling incl. begravningsavgift and kyrkoavgift; tax tables for monthly pay; grundavdrag tables | REST API per dataset under `https://skatteverket.entryscape.net/rowstore/dataset/<id>` (JSON, filter by column, the `år` filter must be URL-encoded). Catalogue on skatteverket.se under "API:er och öppna data" | CC0 |
| Riksdagen, open data | Consolidated law text and metadata | `https://data.riksdagen.se/dokumentstatus/sfs-1999-1229.json`; the fields `subtitel` ("t.o.m. SFS ...") and `systemdatum` change when a law is amended. Trails publication by some days | Free with "Källa: Sveriges riksdag"; must not look like the Riksdag is behind the service |
| Svensk författningssamling | Newly published laws and ordinances | RSS: `https://svenskforfattningssamling.se/regulations/rss.xml/rss.xml` (SFS number in `dc:creator`, Swedish date format) | Not stated |

Skatteverket dataset ids (2026-12-14):

- Tax rates per kommun and församling: `c67b320b-ffee-4876-b073-dd9236cd2a99` (2027 present)
- Tax tables, monthly pay: `88320397-5c32-4c16-ae79-d36d95b17b95` (2027 present; next year's
  tables are added in mid-December)
- Grundavdrag, under the age limit: `ebbd8d70-9b9c-4327-b2ce-a371ee66744c` (2027 not present
  yet). A sibling dataset covers people over the age limit.

## Read from a web page by the checker

- Pensionsmyndigheten, "Riktålder för allmän pension": riktålder and the lowest age for
  inkomstpension and premiepension per birth year. Decided for people born up to 1965, a forecast
  that is redone every year after that. Stored in `packages/rules/data/pensionsaldrar.ts`; the
  checker reads the page's "Född <år>" blocks and reports any difference.

## Skatteverket's calculator as a check

Skatteverket's e-service "Räkna ut din skatt" (skatteverket.se/skatteutrakning) posts to an
open endpoint and gets every line of the tax computation back:
`https://www7.skatteverket.se/portal-wapi/open/skatteberakning/fysisk/v1/public/api/rakna-ut-skatt`.
It covers the current income year and some years back, not future years. The checker sends
invented personas (never real figures) and compares each line with the engine:
`pnpm --filter check-rules jamfor-skatteverket`. On 2026-12-15 all seventeen personas matched on
every line for income year 2026. The endpoint is not documented as a public API, so it can
change without notice; a failure to reach it is reported as "attention", not as a difference.

## No machine-readable source found

- Skatteverket's "Belopp och procent" constants (skiktgräns, brytpunkt, jobbskatteavdrag and
  the like): web pages only.
- Pensionsmyndigheten (inkomstbasbelopp, inkomstindex, riktålder, balanstal): web pages and
  reports only. Changes can be noticed through the law feeds above.
- minPension: no export and no API. Its FAQ says the service is not designed for data export.
  Users type their pension figures in by hand.

The tax rates per kommun and församling are imported with
`pnpm --filter check-rules import-skattesatser <year>` and compared with the source by the
scheduled checker.

Re-check this file when a year is added (`add-rule-year` skill).
