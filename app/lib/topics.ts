export interface Topic {
  id: string;
  title: string;
  description: string;
  icon: string;
}

export const topics: Topic[] = [
  {
    id: "1",
    title: "Funktionen",
    description: "Lineare, quadratische, exponentielle & trigonometrische Funktionen",
    icon: "ƒ",
  },
  {
    id: "2",
    title: "Folgen und Reihen",
    description: "Arithmetische & geometrische Folgen, Konvergenz, Reihen",
    icon: "∑",
  },
  {
    id: "3",
    title: "Differentialrechnung I",
    description: "Grenzwerte, Ableitungsbegriff, Ableitungsregeln",
    icon: "∂",
  },
  {
    id: "4",
    title: "Differentialrechnung II",
    description: "Kurvendiskussion, Extremwerte, Optimierung",
    icon: "∇",
  },
  {
    id: "5",
    title: "Integralrechnung",
    description: "Stammfunktionen, bestimmte Integrale, Flächenberechnung",
    icon: "∫",
  },
];

export function getTopicById(id: string) {
  return topics.find((t) => t.id === id);
}
