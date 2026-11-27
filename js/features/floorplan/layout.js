// Where each table and chair goes on the floor plan. These are plain numbers, with no 3D library
// involved, so they can be tested. One unit is about one metre. "x" runs left to right and "z" runs
// from the back of the room to the front.

// How far the chairs sit from the edge of a table.
export const CHAIR_GAP = 0.38;

// Bigger parties get a bigger round table.
export function tableRadius(seats) {
  return 0.5 + seats * 0.07;
}

// Places the tables in a grid, centred on the middle of the room, with a chair for every seat spaced
// evenly around each table.
export function layoutTables(tables, { columns = 3, spacing = 3.6 } = {}) {
  const rows = Math.ceil(tables.length / columns);
  return tables.map((table, index) => {
    const x = ((index % columns) - (columns - 1) / 2) * spacing;
    const z = (Math.floor(index / columns) - (rows - 1) / 2) * spacing;
    const radius = tableRadius(table.seats);
    const chairs = Array.from({ length: table.seats }, (_, seat) => {
      const angle = (2 * Math.PI * seat) / table.seats;
      const distance = radius + CHAIR_GAP;
      return { x: x + Math.sin(angle) * distance, z: z + Math.cos(angle) * distance, angle };
    });
    return { id: table.id, name: table.name, seats: table.seats, x, z, radius, chairs };
  });
}

// The size of the floor: enough to hold every table and chair, with a margin all round.
export function floorSize(layout, margin = 1.4) {
  const edges = layout.flatMap((table) => [
    table.x - table.radius - CHAIR_GAP - margin,
    table.x + table.radius + CHAIR_GAP + margin,
  ]);
  const depths = layout.flatMap((table) => [
    table.z - table.radius - CHAIR_GAP - margin,
    table.z + table.radius + CHAIR_GAP + margin,
  ]);
  return {
    width: Math.max(...edges) - Math.min(...edges),
    depth: Math.max(...depths) - Math.min(...depths),
  };
}
