import { CAREER } from "./career";

export const ERA_CONTENT = {
  mclaren: {
    head: { tag: "01 / THE MENTALITY", title: "FEARLESS ROOKIE", copy: "Nine races, nine podiums. At 22, Hamilton won four Grands Prix and finished second in the championship in his debut season." },
    shoulders: { tag: "02 / THE RECORDS", title: "YOUNGEST CHAMPION", copy: "In the rain at Interlagos, Hamilton took fifth on the final lap. At 23, he won the 2008 championship by a single point." },
    heart: { tag: "03 / THE PEOPLE", title: "DAD'S SACRIFICE", copy: "Anthony Hamilton worked several jobs to keep Lewis in karting. Father and son made it all the way to the Formula 1 grid together." },
    hand: { tag: "04 / THE SILVERWARE", title: "FIRST TROPHIES", copy: "In Montréal in 2007, Hamilton took his first pole on Saturday and his first win on Sunday. He went on to win 21 races for McLaren." },
    helmet: { tag: "05 / THE HELMET", title: "THE YELLOW LID", copy: "The same bright yellow he wore in karts — chosen by his dad so he'd always be visible from the back of the grid." },
    shoes: { tag: "06 / THE FOOTWORK", title: "RAW SPEED", copy: "On a soaking track at Silverstone in 2008, Hamilton won his first British Grand Prix. The gap to second place was 68 seconds." },
  },
  mercedes: {
    head: { tag: "01 / THE MENTALITY", title: "THE GAMBLE", copy: "Hamilton left McLaren for Mercedes in 2013. A year later, he won the first championship of the turbo-hybrid era." },
    shoulders: { tag: "02 / THE RECORDS", title: "THE DYNASTY", copy: "Between 2014 and 2020, Hamilton won six championships in seven seasons. He finished his Mercedes career with 84 Grand Prix victories." },
    heart: { tag: "03 / THE PEOPLE", title: "STILL WE RISE", copy: "Before races, Hamilton took a knee on the grid. He used his time in front of the cameras to speak out against racism." },
    hand: { tag: "04 / THE SILVERWARE", title: "RECORD BREAKER", copy: "At Portimão in 2020, Hamilton took pole, fastest lap and the win. Victory number 92 moved him past Michael Schumacher’s record." },
    helmet: { tag: "05 / THE HELMET", title: "PURPLE REIGN", copy: "Purple became Hamilton’s signature colour at Mercedes. He also wore Senna’s yellow and carried the Pride flag on his helmet." },
    shoes: { tag: "06 / THE FOOTWORK", title: "THE STANDARD", copy: "Hamilton took 78 poles with Mercedes. Ten came in the 2020 season alone, at the wheel of the black W11." },
  },
  ferrari: {
    head: { tag: "01 / THE MENTALITY", title: "THE NEW CHAPTER", copy: "At 40, Hamilton arrived in Maranello. After twelve seasons with Mercedes, he pulled on a red race suit for a new chapter with Ferrari." },
    shoulders: { tag: "02 / THE RECORDS", title: "SEVEN CROWNS", copy: "One title with McLaren and six with Mercedes. Hamilton arrived at Ferrari level with Michael Schumacher on seven world championships." },
    heart: { tag: "03 / THE PEOPLE", title: "HIS PEOPLE", copy: "Long before the red suit, Anthony and Carmen knew Lewis as a boy with a kart. His dad worked several jobs to keep him racing." },
    hand: { tag: "04 / THE SILVERWARE", title: `${CAREER.wins} WINS`, copy: "In Barcelona in 2026, Hamilton started second, set the fastest lap and crossed the line first. It was his first Grand Prix win for Ferrari." },
    helmet: { tag: "05 / THE HELMET", title: "BACK TO YELLOW", copy: "The yellow of his karting days returned in Maranello. Against a red Ferrari, the helmet recalls the colours of the Scuderia’s shield." },
    shoes: { tag: "06 / THE FOOTWORK", title: `${CAREER.poles} POLES`, copy: "Hamilton’s first pole in red came in Mexico City. It made Ferrari the third team he had put at the front of a Grand Prix grid." },
  },
};

// Points in each source image, including transparent margins.
export const LAYOUTS = {
  ferrari: {
    name: "Scuderia Ferrari",
    img: "/images/lewis-ferrari.webp",
    ratio: "536 / 1139",
    spots: [
      { id: "head", top: "5%", left: "14%" },
      { id: "shoulders", top: "18%", left: "16%" },
      { id: "heart", top: "27%", left: "40%" },
      { id: "hand", top: "45%", left: "12%" },
      { id: "helmet", top: "61%", left: "82%" },
      { id: "shoes", top: "93%", left: "35%" },
    ],
  },
  mclaren: {
    name: "McLaren",
    img: "/images/lewis-mclaren.webp",
    ratio: "751 / 1222",
    spots: [
      { id: "head", top: "10%", left: "23%" },
      { id: "shoulders", top: "20%", left: "11%" },
      { id: "heart", top: "28%", left: "42%" },
      { id: "hand", top: "46%", left: "1%" },
      { id: "helmet", top: "41%", left: "23%" },
      { id: "shoes", top: "93%", left: "33%" },
    ],
  },
  mercedes: {
    name: "Mercedes-AMG",
    img: "/images/lewis-mercedes.webp",
    ratio: "538 / 1186",
    spots: [
      { id: "head", top: "7%", left: "13%" },
      { id: "shoulders", top: "20%", left: "13%" },
      { id: "heart", top: "27%", left: "44%" },
      { id: "hand", top: "51%", left: "8%" },
      { id: "helmet", top: "62%", left: "80%" },
      { id: "shoes", top: "93%", left: "34%" },
    ],
  },
};
