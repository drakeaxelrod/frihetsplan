/**
 * Payout rules of collectively agreed occupational pension schemes. These come from the
 * agreement texts and the default insurers' terms, not from tax law, and they are not per
 * income year. Read 2026-12-15. Other insurers a person may have chosen can have other terms.
 *
 * What is not here because no source read states it: the amounts. Neither the agreements nor
 * the insurers publish the return and mortality assumptions behind the monthly amount.
 */
export interface Tjanstepensionsavtal {
  readonly namn: string;
  /** Earliest age for payout. */
  readonly tidigasteAlder: number;
  /**
   * Set when the scheme ties its earliest age to the lowest age for inkomstpension and
   * premiepension: the earliest age is that age plus this number (zero or negative), if that
   * is higher than `tidigasteAlder`. The engine uses the person's own lowest age (by birth
   * year); the agreements say "den gällande åldern", so this is a reading, stated as such.
   */
  readonly tidigasteAlderRelativtAllmanPension?: number;
  /**
   * The age from which the pension is paid if the person chooses nothing. Null when the
   * scheme has none and pays on application.
   */
  readonly ordinarieAlder: number | null;
  /** A later ordinary age that the agreement has already decided, and when it starts. */
  readonly kommandeOrdinarieAlder?: { readonly alder: number; readonly franDatum: string };
  /** Shortest fixed payout period, in years. The default is lifelong. */
  readonly kortasteTid: number;
  /**
   * Whether the scheme allows a period shorter than `kortasteTid` when the payout runs to 65,
   * and then only on conditions the engine does not check.
   */
  readonly kortareTidTillSlutalderMedVillkor: boolean;
  /** Longest fixed period the default insurer states, if it states one. */
  readonly langstaTid: number | null;
  readonly kallor: readonly { readonly title: string; readonly url: string; readonly readOn: string }[];
  readonly notes: string;
  /**
   * What the employer pays in to the pension, as shares of the wage. Present only for schemes
   * that are premium-based throughout and whose rates were read from the agreement or its
   * administrator. Not per income year: `galler` lists the years the wording was verified for.
   */
  readonly premie?: Premie;
}

export interface Premie {
  /** Percent of the wage up to the threshold. */
  readonly underGrans: string;
  /** Percent of the part of the wage above the threshold, up to the cap. */
  readonly overGrans: string;
  /** The threshold, in inkomstbasbelopp per year. */
  readonly gransInkomstbasbelopp: string;
  /**
   * Wage above this, in inkomstbasbelopp per year, earns nothing. Null when no cap was read:
   * the engine then refuses wages above 30 inkomstbasbelopp for the scheme instead of guessing.
   */
  readonly takInkomstbasbelopp: string | null;
  /** Premiums are paid from the month the person reaches this age. Null: no lower age read. */
  readonly franAlder: number | null;
  /**
   * The engine computes premiums until the person reaches this age. For most schemes that is
   * where premiums stop; for some they continue at other rates, which `notes` then says and
   * the engine does not compute. Null: no age read.
   */
  readonly tillAlder: number | null;
  /**
   * A fee, in percent of the premium, that the scheme's administrator keeps before the money
   * reaches the pension.
   */
  readonly formedlingsavgiftProcent?: string;
  /**
   * The premium for a half year is credited to the pension only if it is above this many
   * percent of the inkomstbasbelopp; otherwise it is paid out as cash.
   */
  readonly lagstaAvgiftPerHalvarProcentAvInkomstbasbelopp?: string;
  /** The income years the rates were verified for. */
  readonly galler: readonly number[];
  readonly kalla: { readonly title: string; readonly url: string; readonly readOn: string };
  readonly notes: string;
}

const READ = "2026-12-15";
const PREMIE_READ = "2026-12-21";

/**
 * Not a rule: for a scheme whose upper wage limit was not read, the engine does not compute
 * premiums for wages above this many inkomstbasbelopp, where the other schemes have theirs.
 */
export const PREMIE_RAKNAS_INTE_OVER_INKOMSTBASBELOPP = "30";

export const TJANSTEPENSIONSAVTAL: Readonly<
  Record<"itp1" | "itp2" | "saf_lo" | "akap_kr" | "pa16_avd1" | "pa16_avd2", Tjanstepensionsavtal>
> = {
  itp1: {
    namn: "ITP 1",
    tidigasteAlder: 55,
    ordinarieAlder: 66,
    kommandeOrdinarieAlder: { alder: 67, franDatum: "2028-01-01" },
    kortasteTid: 5,
    kortareTidTillSlutalderMedVillkor: false,
    langstaTid: null,
    kallor: [
      {
        title: "ITP-planen, avdelning 1 (avtalstext, PTK), punkt 7.5",
        url: "https://www.ptk.se/wp-content/uploads/2026/11/Avtal_ITP1_2026-12-01.pdf",
        readOn: READ,
      },
      {
        title: "Viktigt att veta om Alecta Optimal Pension, gäller från 15 mars 2026",
        url: "https://www.alecta.se/media/2pflafmr/7000_viktig-information-om-alecta-optimal-pension.pdf",
        readOn: READ,
      },
    ],
    notes:
      'Agreement, 7.5: "Pensionen kan tidigast börja utbetalas från 55 års ålder." "Avgifterna ska ' +
      "finansiera en livsvarig pension. Denna kan dock, om tjänstemannen så önskar, betalas ut helt " +
      'eller delvis under en begränsad tid om minst fem år. Pensionen betalas ut från och med den ' +
      'månad under vilken tjänstemannen fyller 66 år eller annan tidpunkt som den anställde begär." ' +
      'The wording in force from 2028-01-01 says "fyller 67 år". Alecta, the default insurer: ' +
      '"Tidigare uttag förutsätter att du slutar arbeta och kan göras tidigast från månaden efter ' +
      'du fyllt 55 år." "Har du ITP 1 är den kortaste tiden 5 år." Alecta gives a three-year ' +
      "exception only for Livsarbetstidspension, not for ITP 1. No source read states a longest " +
      "fixed period.",
    premie: {
      underGrans: "4.5",
      overGrans: "30.0",
      gransInkomstbasbelopp: "7.5",
      takInkomstbasbelopp: "30",
      franAlder: 25,
      tillAlder: 66,
      galler: [2026, 2027],
      kalla: {
        title: "ITP-planen, avdelning 1 (avtalstext, PTK), punkt 7.1",
        url: "https://www.ptk.se/wp-content/uploads/2026/11/Avtal_ITP1_2026-12-01.pdf",
        readOn: PREMIE_READ,
      },
      notes:
        '7.1: "Intjänande av ålderspension sker genom att arbetsgivaren månatligen betalar en ' +
        "avgift till den anställdes ålderspension från och med den månad tjänstemannen fyller 25 " +
        'år till och med månaden före den under vilken tjänstemannen fyller 66 år." "Avgiften ska ' +
        "vara 4,5 procent på den anställdes pensionsmedförande lön på lönedelar upp till och med " +
        "7,5 inkomstbasbelopp. På lönedelar som för viss månad överstiger 7,5 inkomstbasbelopp/12 " +
        'och understiger 30 inkomstbasbelopp/12 ska avgiften vara 30,0 procent." From 2028-01-01 ' +
        'the same point reads "fyller 24 år" and "fyller 67 år". Collectum states the same rates ' +
        "with the thresholds in kronor (aktuella premier och basbelopp).",
    },
  },
  saf_lo: {
    namn: "Avtalspension SAF-LO",
    tidigasteAlder: 55,
    ordinarieAlder: 65,
    kortasteTid: 5,
    kortareTidTillSlutalderMedVillkor: true,
    langstaTid: 20,
    kallor: [
      {
        title: "Bestämmelser för Avtalspension SAF-LO från 2026-01-01 (Fora F0265), § 6",
        url: "https://www.fora.se/globalassets/3.-kundservice/dokument/forsakringsvillkor/f0265.pdf",
        readOn: READ,
      },
      {
        title: "AMF, försäkringsvillkor för fondförsäkring Avtalspension SAF-LO, från 2026-01-01",
        url: "https://www.amf.se/globalassets/pdf/villkor/584.027.pdf",
        readOn: READ,
      },
    ],
    notes:
      'Bestämmelser § 6: "Pensionen kan tidigast börja utbetalas från 55 års ålder." "Den anställde ' +
      'uppnår pensionsåldern vid ingången av den kalendermånad under vilken han fyller 65 år." AMF, ' +
      'the default insurer, 6.3.2: "Utbetalningstiden kan vara mellan 5 och 20 år eller livsvarig. ' +
      "Vid partiellt uttag och under vissa förutsättningar vid helt förtida uttag är kortare " +
      'utbetalningstid än 5 år möjligt." 6.3.3: "Vid helt förtida uttag på kortare tid än 5 år före ' +
      "65 år krävs att försäkrad helt avstår från fortsatt förvärvsarbete. Vid sådant uttag ska " +
      'utbetalning alltid pågå minst fram till 65 års ålder".',
    premie: {
      underGrans: "4.5",
      overGrans: "30",
      gransInkomstbasbelopp: "7.5",
      takInkomstbasbelopp: null,
      franAlder: 22,
      tillAlder: 65,
      // The page's text is in 2026 kronor ("Det motsvarar en månadslön på 52 125 kronor"). Its
      // figures for 2027 are in a calculator on the page that was not read, so 2027 is left out
      // until they have been.
      galler: [2026],
      formedlingsavgiftProcent: "1.5",
      kalla: {
        title: "Fora: Så mycket betalas in till din tjänstepension",
        url: "https://www.fora.se/privat/forsta-din-pension/sa-mycket-betalas-in/",
        readOn: PREMIE_READ,
      },
      notes:
        '"Arbetsgivaren betalar en summa motsvarande 4,5 procent av lön under 7,5 inkomstbasbelopp ' +
        'delat med 12." "För de delar av din lön som ligger över 7,5 inkomstbasbelopp delat med ' +
        '12, betalar arbetgivaren in 30 procent." "Inbetalningarna till Avtalspension SAF-LO ' +
        'börjar den månad som du fyller 22 år och slutar när du fyller 65 år." "Foras ' +
        'förmedlingsavgift på 1,5 procent har dragits av" (under the page\'s table of what reaches ' +
        "the pension: 20 000 kr a month gives 10 638 kr a year, 30 000 gives 15 960, 40 000 gives " +
        "21 276, 60 000 gives 55 656). The engine takes the fee off the year's premium; Fora's " +
        "table rounds per month, so the two can differ by a few kronor. No upper wage limit for " +
        "the higher rate was read.",
    },
  },
  itp2: {
    namn: "ITP 2",
    tidigasteAlder: 55,
    ordinarieAlder: 65,
    kortasteTid: 5,
    kortareTidTillSlutalderMedVillkor: false,
    langstaTid: null,
    kallor: [
      {
        title: "Avtal om ITP och TGL, ITP-planen avdelning 2, gäller från 2026-01-01 (PTK)",
        url: "https://www.ptk.se/wp-content/uploads/2025/12/Avtal_ITP_och_TGL_2026.pdf",
        readOn: READ,
      },
      {
        title: "Alecta, försäkringsvillkor för förmånsbestämd ITP 2, från 27 augusti 2026",
        url: "https://www.alecta.se/globalassets/dokument/forsakringsvillkor/2167-forsakringsvillkor_formbestamd-itp-2.pdf",
        readOn: READ,
      },
    ],
    notes:
      "The defined-benefit ålderspension. Agreement, 13: \"Tjänsteman som lämnar sin anställning har " +
      'rätt att ta ut ålderspension i förtid, dock tidigast från 55 års ålder." 5.1: ' +
      '"Pensionsåldern är 65 år". Alecta 5.8: "Den försäkrade kan begära att pensionen betalas ut ' +
      'under en valfri begränsad tid uttryckt i hela månader, dock minst 60 månader (fem år)." ' +
      "Early payout requires having stopped work or working under eight hours a week. How much " +
      "early or time-limited payout lowers the amount is not published (it follows Alecta's " +
      "actuarial guidelines), so the engine cannot compute it. ITPK is a separate premium-based " +
      "part with its own terms (ursprunglig ITPK: at least two years, paid for five years from 65 " +
      "by default).",
  },
  akap_kr: {
    namn: "AKAP-KR",
    tidigasteAlder: 62,
    tidigasteAlderRelativtAllmanPension: -2,
    ordinarieAlder: null,
    kortasteTid: 10,
    kortareTidTillSlutalderMedVillkor: false,
    langstaTid: null,
    kallor: [
      {
        title: "AKAP-KR, överenskommelse i lydelse från 2026-01-01 (SKR), § 7",
        url: "https://skr.se/download/18.341cced519e89087ca31c4da/1780487997997/AKAP-KR-overenskommelse-om%20-Avgiftsbestamd-Kollektivavtalad-Pension-i-lydelse-2026-01-01.pdf",
        readOn: READ,
      },
    ],
    notes:
      '§ 7: "dock tidigast från 62 års ålder." "Från år 2026 följer lägsta ålder för utbetalning av ' +
      "avgiftsbestämd ålderspension den gällande ålder för tidigast uttag av allmän pension minus " +
      'två år." "Utbetalning ska ske månadsvis och livsvarigt" unless the person chooses "utbetalning ' +
      'under kortare tid, dock som lägst 10 år." There is no ordinary age: payout starts on ' +
      "application, and automatically twelve months after the age in 32 a § LAS. Earlier " +
      "defined-benefit rights under KAP-KL are a separate agreement and are not covered.",
    premie: {
      underGrans: "6",
      overGrans: "31.5",
      gransInkomstbasbelopp: "7.5",
      takInkomstbasbelopp: "30",
      franAlder: null,
      // From 69 the rate is 6 percent on the whole wage (§ 3 with 32 a § LAS: "till utgången
      // av den månad då han eller hon fyller 69 år",
      // https://data.riksdagen.se/dokument/sfs-1982-80.text, read 2026-12-21). The engine
      // computes the two-rate premium up to that age and nothing after it.
      tillAlder: 69,
      lagstaAvgiftPerHalvarProcentAvInkomstbasbelopp: "0.75",
      // The document is the wording in force from 2026-01-01, read in December 2026, and holds
      // no kronor amounts. It is taken to apply to 2027 as well; a new wording would change this.
      galler: [2026, 2027],
      kalla: {
        title: "AKAP-KR i lydelse fr.o.m. 2026-01-01 (SKR), §§ 1-3",
        url: "https://skr.se/download/18.341cced519e89087ca31c4da/1780487997997/AKAP-KR-overenskommelse-om%20-Avgiftsbestamd-Kollektivavtalad-Pension-i-lydelse-2026-01-01.pdf",
        readOn: PREMIE_READ,
      },
      notes:
        '§ 3: "Pensionsavgiften är 6 procent på den pensionsgrundande lönen till och med ett ' +
        'gränsvärde som för ett halvt kalenderår uppgår till 7,5 inkomstbasbelopp delat med två." ' +
        '"Pensionsavgiften är 31,5 procent på de delar av den pensionsgrundande lönen som för ett ' +
        "halvt kalenderår överstiger gränsvärdet 7,5 inkomstbasbelopp delat med två, intill dess " +
        'att arbetstagaren fyllt i 32 a § LAS angiven ålder." § 2: "begränsas till högst 30 ' +
        'inkomstbasbelopp delat med två." The agreement counts per half calendar year; the engine ' +
        "counts per year, which is the same for a wage that is even over the year. § 2 also " +
        "counts wage lost during leave under föräldraledighetslagen as wage, which the engine " +
        'does not model. § 3: the avgift is credited "endast om den för halva kalenderåret, efter ' +
        'uppräkning enligt § 4, är högre än 0,75 procent av samma års inkomstbasbelopp"; otherwise ' +
        "it is paid out as cash. The agreement also has a partiell nedtrappningsförmån: by " +
        "individual agreement the working time can go down to 80 percent with the avgift counted " +
        "on the full wage. The engine does not model it; the page says so.",
    },
  },
  pa16_avd1: {
    namn: "PA 16 avdelning I (född 1988 eller senare)",
    tidigasteAlder: 55,
    tidigasteAlderRelativtAllmanPension: 0,
    ordinarieAlder: null,
    kortasteTid: 10,
    kortareTidTillSlutalderMedVillkor: false,
    langstaTid: null,
    kallor: [
      {
        title: "PA 16 pensionsavtal, bilaga 1, med ändringar till 2023-12-31 (Arbetsgivarverket)",
        url: "https://www.arbetsgivarverket.se/globalassets/arbetsgivarverket/avtal-och-skrifter/avtal/pa-16-pensionsavtal/pa16-pensionsavtal-bilaga1-20231231.pdf",
        readOn: READ,
      },
    ],
    notes:
      'Avd I 8 kap. 1 §: "Utbetalning kan tidigast ske från den ålder som allmän ålderspension enligt ' +
      'författning tidigast utbetalas." 2 §: lifelong by default, or a shorter time "förutsatt att ' +
      "den tänkta utbetalningstiden inte understiger tio år för ålderspension valbar, fem år för " +
      'ålderspension obligatorisk och ett år för ålderspension flex." The shortest period here is ' +
      "the one for ålderspension valbar; the obligatorisk part (Kåpan Tjänste) allows five to " +
      "twenty years, and the flex part can be paid from 63. No ordinary age: payout on " +
      "application, and automatically from 72.",
  },
  pa16_avd2: {
    namn: "PA 16 avdelning II (född 1987 eller tidigare)",
    tidigasteAlder: 63,
    ordinarieAlder: 65,
    kortasteTid: 10,
    kortareTidTillSlutalderMedVillkor: false,
    langstaTid: null,
    kallor: [
      {
        title: "PA 16 pensionsavtal, bilaga 1, med ändringar till 2023-12-31 (Arbetsgivarverket)",
        url: "https://www.arbetsgivarverket.se/globalassets/arbetsgivarverket/avtal-och-skrifter/avtal/pa-16-pensionsavtal/pa16-pensionsavtal-bilaga1-20231231.pdf",
        readOn: READ,
      },
      {
        title: "Övergångsbestämmelser PA 16, bilaga 2 till förhandlingsprotokoll 2023-05-05",
        url: "https://www.arbetsgivarverket.se/globalassets/arbetsgivarverket/avtal-och-skrifter/avtal/pa-16-pensionsavtal/overgangsbestammelser-pa16-bilaga2-forhandlingsprotokoll-20230505.pdf",
        readOn: READ,
      },
    ],
    notes:
      "The premium-based parts. Avd II 3 kap. 6 §: \"dock tidigast vid utgången av kalendermånaden " +
      'före den månad då arbetstagaren fyller 63 år"; shorter than lifelong only if the time "inte ' +
      "understiger tio (10) år för individuell ålderspension respektive fem (5) år för " +
      'kompletterande ålderspension och ett (1) år för ålderspension flex." The shortest period ' +
      "here is the one for individuell ålderspension. People born 1965 or earlier keep 61 as the " +
      "earliest age (övergångsbestämmelser 5 §), which the engine does not apply. The " +
      "defined-benefit part (65 as the age the pension is computed for; from 63 only on leaving " +
      "the job; lifelong, or temporary only up to 65) is reduced actuarially by SPV's guidelines, " +
      "which are not published, so the engine cannot compute it.",
  },
};
