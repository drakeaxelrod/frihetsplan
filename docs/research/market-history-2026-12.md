# Historical returns: sources and licences, December 2026

Read on 2026-12-16 by a research agent that opened each page. For Phase 4 (historical
sequences in `packages/sim`). "Not verified" is said where it applies.

## Recommendation
Use the Riksbank's Historical Monetary Statistics of Sweden, Volume II, chapter 6
(Daniel Waldenström), Table II.A6.2: annual Swedish stock returns including dividends,
1870 to 2012, with the consumer price index used to deflate them. That gives 142 yearly real
returns (1871 to 2012). Swedish equities only; the series stops in 2012 and the product must
say so.

- File: https://www.riksbank.se/globalassets/media/forskning/monetar-statistik/volym2/volumeiich6stocksandbonds.xls
- Chapter: https://www.riksbank.se/globalassets/media/forskning/monetar-statistik/volym2/chapter6_-volume2_140613.pdf
- Terms (Riksbank, "Open data, information available for re-use"): "The Riksbank's open data is
  freely available and may be further used without any special consent or agreement being
  required. Enter source, Sveriges riksbank and date." Processed statistics may not name the
  Riksbank as the source of the processed figures, and a service may not be presented as an
  official collaboration.
  https://www.riksbank.se/en-gb/about-the-riksbank/about-the-website/open-data--information-available-for-re-use/
- Open point: the series is authored by Waldenström in a book published by the Riksbank and
  Ekerlids. No statement was found that the open-data terms cover this file. Ask
  registratorn@riksbank.se before launch.
- Check values (Table 6.1, book p. 242): real total return 1870 to 2012 is 7.9 % arithmetic
  and 6.1 % geometric. From the real return index: 2008 is -39.87 %, 1918 is -42.54 % (the
  worst year), 2012 is +16.86 %. Do not use the 1901 to 2012 figures in the text as fixtures:
  the text and the table disagree.
- The CPI in the table looks like a year-end index. Do not mix it with SCB's annual averages.

## Not usable
| Source | Why |
| --- | --- |
| Jordà-Schularick-Taylor Macrohistory Database | CC BY-NC-SA 4.0: non-commercial only |
| Kenneth French data library | "We do not allow redistribution of the data in any form" |
| MSCI indices | Redistribution prohibited without written consent |
| SIX Return Index (SIXRX) | Needs a licence agreement; fees not checked |
| Waldenström's own updated files (to 2022) | No licence stated; needs his permission |
| Shiller's US data | No licence stated; US only |

## Gaps
- Nothing after 2012, no global equities, and no verified bond return series.
- SCB's CPI (CC BY 4.0) is available for other uses: table "CPI, Historical numbers, 1830-".
