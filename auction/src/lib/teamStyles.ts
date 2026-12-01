// Christmas team names and colours handed out to generated teams (all editable by
// organizers). Deep tones: white text on each is at least 5.4:1, each reads as text on
// the light big-screen background, and neighbouring tables get contrasting colours.
const NAMES = [
  "Jingle Bells",
  "Snowflakes",
  "Reindeer Rangers",
  "Elf Squad",
  "Candy Canes",
  "Gingerbread Gang",
  "Mistletoe Mob",
  "Nutcrackers",
  "Sleigh Riders",
  "Frosty Crew",
  "Holly Jollies",
  "Tinsel Titans",
  "North Pole Posse",
  "Sugar Plums",
  "Yule Logs",
  "Merry Makers",
  "Snow Angels",
  "Cocoa Crew",
  "Twinkle Lights",
  "Santa's Helpers",
  "Winter Wonders",
  "Stocking Stuffers",
  "Polar Bears",
  "Silver Bells",
];

const COLORS = [
  "#B3122E", // Christmas red
  "#1E6B3A", // pine
  "#8A6100", // gold
  "#1D4E89", // winter blue
  "#6B2D8C", // plum
  "#9A4A12", // gingerbread
  "#0F6E5E", // evergreen
  "#A11A5E", // berry
  "#4F6B12", // holly
  "#3B3F99", // indigo
  "#5C3B26", // chocolate
  "#0B6E8F", // frost
  "#7D1F3D", // burgundy
  "#8B2323", // cranberry
];

// The style of the `index`th team made. Names repeat with a number after 24 teams.
export function teamStyle(index: number) {
  const round = Math.floor(index / NAMES.length);
  return {
    name: NAMES[index % NAMES.length] + (round > 0 ? ` ${round + 1}` : ""),
    color: COLORS[index % COLORS.length],
  };
}
