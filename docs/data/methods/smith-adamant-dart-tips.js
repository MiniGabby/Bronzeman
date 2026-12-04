export default {
  id: "smith-adamant-dart-tips",
  name: "Smithing Adamant dart tips",
  tags: ["money", "training"],
  guide: "https://oldschool.runescape.wiki/w/Adamant_dart_tip",
  reqs: { skills: { Smithing: 74 }, quests: ["The Tourist Trap"], items: ["Hammer"] },
  action: "bar",
  actionLabel: "Bars per hour",
  actionsPerHour: 950,
  presets: [["Wiki pace", 950], ["Prifddinas", 1000], ["Relaxed", 700]],
  inputs:  [{ id: 2361, qty: 1 }],    // Adamantite bar
  outputs: [{ id: 823, qty: 10 }],   // Adamant dart tip (10 per bar)
  xp: { Smithing: 62.5 },
  note: "Smith dart tips at an anvil next to a bank: Varrock west bank is the best spot without requirements. Each bar makes 10 dart tips."
};
