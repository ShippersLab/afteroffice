export const FLOORS = {
  label: "Floors",
  panel: "Floor navigator",
  named: (floor: number, name: string) => `${floor} ${name}`,
  up: "Go up one floor",
  down: "Go down one floor",
  list: "Show all floors",
  hideList: "Hide floor list",
  full: "Full",
  online: (online: number, capacity: number) => `${online} of ${capacity} agents`,
  enter: (floor: number, name: string) => `Go to floor ${floor}, ${name}`,
} as const;
