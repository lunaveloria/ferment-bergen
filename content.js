// Innhold til siden "Forskning og videoer", per art.
// For å legge til en studie eller video: kopier en oppføring og endre den.
//
// "type" for studier: "Studie på mennesker", "Dyrestudie", "Oversiktsartikkel"
// Video: lim inn YouTube-ID-en (delen etter "watch?v=" i lenken).
// Titlene på studiene står på engelsk, slik de er publisert.

window.SITE_CONTENT = {
  reuteri: {
    studies: [
      {
        title: "Lactobacillus reuteri reduces bone loss in older women with low bone mineral density",
        authors: "Nilsson AG mfl.",
        journal: "Journal of Internal Medicine",
        year: 2018,
        type: "Studie på mennesker",
        strain: "ATCC PTA 6475",
        summary: "Randomisert, placebokontrollert studie med 90 kvinner i alderen 75–80 år med lav beintetthet. Etter ett år hadde gruppen som fikk L. reuteri mistet omtrent halvparten så mye bein i leggen som placebogruppen.",
        query: "Lactobacillus reuteri reduces bone loss in older women with low bone mineral density",
      },
      {
        title: "Prophylactic use of a probiotic in the prevention of colic, regurgitation, and functional constipation",
        authors: "Indrio F mfl.",
        journal: "JAMA Pediatrics",
        year: 2014,
        type: "Studie på mennesker",
        strain: "DSM 17938",
        summary: "Randomisert, placebokontrollert studie på nyfødte. Spedbarn som fikk L. reuteri de tre første månedene, gråt mindre og hadde mindre gulping og forstoppelse.",
        query: "Indrio prophylactic use of a probiotic prevention of colic regurgitation functional constipation",
      },
      {
        title: "Microbial symbionts accelerate wound healing via the neuropeptide hormone oxytocin",
        authors: "Poutahidis T mfl.",
        journal: "PLoS ONE",
        year: 2013,
        type: "Dyrestudie",
        strain: "ATCC PTA 6475",
        summary: "Mus som fikk L. reuteri i drikkevannet, fikk raskere sårheling i huden. Effekten var avhengig av hormonet oksytocin.",
        query: "Microbial symbionts accelerate wound healing via the neuropeptide hormone oxytocin",
      },
      {
        title: "Microbial reconstitution reverses maternal diet-induced social and synaptic deficits in offspring",
        authors: "Buffington SA mfl.",
        journal: "Cell",
        year: 2016,
        type: "Dyrestudie",
        strain: "MM4-1A (ATCC PTA 6475)",
        summary: "Avkommet til mus som fikk fettrik kost, manglet L. reuteri og var mindre sosiale. Da L. reuteri ble tilført igjen, kom den sosiale atferden tilbake, via en mekanisme som involverer oksytocin.",
        query: "Microbial reconstitution reverses maternal diet-induced social and synaptic deficits in offspring",
      },
      {
        title: "Mechanisms underlying microbial-mediated changes in social behavior in mouse models of autism spectrum disorder",
        authors: "Sgritta M mfl.",
        journal: "Neuron",
        year: 2019,
        type: "Dyrestudie",
        strain: "MM4-1A (ATCC PTA 6475)",
        summary: "Oppfølging av studien fra 2016. L. reuteri bedret den sosiale atferden i flere musemodeller for autisme, via vagusnerven og oksytocin.",
        query: "Mechanisms underlying microbial-mediated changes in social behavior in mouse models of autism spectrum disorder",
      },
    ],

    // Legg til YouTube-videoer her. Eksempel:
    // { id: "dQw4w9WgXcQ", title: "Dr. X om L. reuteri", speaker: "Dr. X, gastroenterolog" },
    videos: [],
  },
};
