const GRID_SIZE = 10;
const SHIPS = [
  { name: "Carrier", length: 5 },
  { name: "Battleship", length: 4 },
  { name: "Cruiser", length: 3 },
  { name: "Submarine", length: 3 },
  { name: "Destroyer", length: 2 },
];

const state = {
  phase: "placement",
  orientation: "horizontal",
  currentShipIndex: 0,
  playerBoard: createEmptyBoard(),
  computerBoard: createEmptyBoard(),
  playerShips: [],
  computerShips: [],
  computerTargets: [],
  playerTurn: true,
};

const playerGridEl = document.getElementById("player-grid");
const computerGridEl = document.getElementById("computer-grid");
const statusEl = document.getElementById("status");
const nextShipEl = document.getElementById("next-ship");
const rotateBtn = document.getElementById("rotate-btn");
const randomizeBtn = document.getElementById("randomize-btn");
const resetBtn = document.getElementById("reset-btn");

function createEmptyBoard() {
  return Array.from({ length: GRID_SIZE }, () =>
    Array.from({ length: GRID_SIZE }, () => ({ shipId: null, attacked: false }))
  );
}

function setStatus(message) {
  statusEl.textContent = message;
}

function setup() {
  resetGame();

  rotateBtn.addEventListener("click", () => {
    state.orientation = state.orientation === "horizontal" ? "vertical" : "horizontal";
    rotateBtn.textContent = `Rotate: ${capitalize(state.orientation)}`;
  });

  randomizeBtn.addEventListener("click", randomizePlayerFleet);
  resetBtn.addEventListener("click", resetGame);
}

function resetGame() {
  state.phase = "placement";
  state.orientation = "horizontal";
  state.currentShipIndex = 0;
  state.playerBoard = createEmptyBoard();
  state.computerBoard = createEmptyBoard();
  state.playerShips = [];
  state.computerShips = [];
  state.playerTurn = true;
  state.computerTargets = generateAllTargets();

  rotateBtn.textContent = "Rotate: Horizontal";
  setStatus("Place all ships to begin.");

  placeComputerShips();
  renderBoards();
  updatePlacementText();
}

function updatePlacementText() {
  if (state.phase !== "placement") {
    nextShipEl.textContent = "All ships placed. Battle started!";
    return;
  }
  const ship = SHIPS[state.currentShipIndex];
  nextShipEl.textContent = `Next ship: ${ship.name} (${ship.length})`;
}

function placeComputerShips() {
  SHIPS.forEach((ship, index) => {
    placeShipRandomly(state.computerBoard, state.computerShips, ship, index);
  });
}

function randomizePlayerFleet() {
  if (state.phase !== "placement") {
    return;
  }

  state.playerBoard = createEmptyBoard();
  state.playerShips = [];

  SHIPS.forEach((ship, index) => {
    placeShipRandomly(state.playerBoard, state.playerShips, ship, index);
  });

  state.currentShipIndex = SHIPS.length;
  beginBattle();
}

function placeShipRandomly(board, shipsList, ship, shipId) {
  let placed = false;

  while (!placed) {
    const orientation = Math.random() < 0.5 ? "horizontal" : "vertical";
    const row = Math.floor(Math.random() * GRID_SIZE);
    const col = Math.floor(Math.random() * GRID_SIZE);

    if (canPlaceShip(board, row, col, ship.length, orientation)) {
      placeShip(board, shipsList, shipId, ship.length, ship.name, row, col, orientation);
      placed = true;
    }
  }
}

function canPlaceShip(board, row, col, length, orientation) {
  for (let i = 0; i < length; i += 1) {
    const r = row + (orientation === "vertical" ? i : 0);
    const c = col + (orientation === "horizontal" ? i : 0);

    if (r >= GRID_SIZE || c >= GRID_SIZE || board[r][c].shipId !== null) {
      return false;
    }
  }

  return true;
}

function placeShip(board, shipsList, shipId, length, name, row, col, orientation) {
  const coordinates = [];

  for (let i = 0; i < length; i += 1) {
    const r = row + (orientation === "vertical" ? i : 0);
    const c = col + (orientation === "horizontal" ? i : 0);

    board[r][c].shipId = shipId;
    coordinates.push({ row: r, col: c, hit: false });
  }

  shipsList.push({ id: shipId, length, name, coordinates, sunk: false });
}

function renderBoards() {
  renderGrid(playerGridEl, state.playerBoard, true);
  renderGrid(computerGridEl, state.computerBoard, false);
}

function renderGrid(container, board, showShips) {
  container.textContent = "";

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.dataset.row = row;
      cell.dataset.col = col;

      const cellState = board[row][col];

      if (showShips && cellState.shipId !== null) {
        cell.classList.add("ship");
      }

      if (cellState.attacked) {
        cell.classList.add(cellState.shipId !== null ? "hit" : "miss");
      }

      if (container === playerGridEl && state.phase === "placement") {
        cell.classList.add("placeable");
        cell.addEventListener("click", () => handlePlayerPlacement(row, col));
      }

      if (container === computerGridEl && state.phase === "battle" && state.playerTurn && !cellState.attacked) {
        cell.classList.add("targetable");
        cell.addEventListener("click", () => handlePlayerAttack(row, col));
      }

      container.appendChild(cell);
    }
  }
}

function handlePlayerPlacement(row, col) {
  if (state.phase !== "placement") {
    return;
  }

  const ship = SHIPS[state.currentShipIndex];

  if (!ship) {
    return;
  }

  if (!canPlaceShip(state.playerBoard, row, col, ship.length, state.orientation)) {
    setStatus("Invalid position for that ship. Try another location.");
    return;
  }

  placeShip(
    state.playerBoard,
    state.playerShips,
    state.currentShipIndex,
    ship.length,
    ship.name,
    row,
    col,
    state.orientation
  );

  state.currentShipIndex += 1;

  if (state.currentShipIndex >= SHIPS.length) {
    beginBattle();
    return;
  }

  setStatus(`Placed ${ship.name}. Continue deploying your fleet.`);
  updatePlacementText();
  renderBoards();
}

function beginBattle() {
  state.phase = "battle";
  state.playerTurn = true;
  setStatus("Battle started! Your turn: attack the computer grid.");
  updatePlacementText();
  renderBoards();
}

function handlePlayerAttack(row, col) {
  if (state.phase !== "battle" || !state.playerTurn) {
    return;
  }

  const result = attackCell(state.computerBoard, state.computerShips, row, col);

  if (!result.valid) {
    return;
  }

  if (checkWin(state.computerShips)) {
    setStatus("You sank all enemy ships. You win!");
    state.phase = "finished";
    renderBoards();
    return;
  }

  state.playerTurn = false;
  setStatus(result.message);
  renderBoards();

  window.setTimeout(computerTurn, 550);
}

function computerTurn() {
  if (state.phase !== "battle") {
    return;
  }

  const index = Math.floor(Math.random() * state.computerTargets.length);
  const { row, col } = state.computerTargets.splice(index, 1)[0];
  const result = attackCell(state.playerBoard, state.playerShips, row, col);

  if (checkWin(state.playerShips)) {
    setStatus(`Computer attacks (${row + 1}, ${col + 1}) and wins the game.`);
    state.phase = "finished";
    renderBoards();
    return;
  }

  state.playerTurn = true;
  setStatus(`Computer attacks (${row + 1}, ${col + 1}). ${result.message} Your turn.`);
  renderBoards();
}

function attackCell(board, shipsList, row, col) {
  const cell = board[row][col];

  if (cell.attacked) {
    return { valid: false, message: "Already attacked." };
  }

  cell.attacked = true;

  if (cell.shipId === null) {
    return { valid: true, message: "Miss!" };
  }

  const ship = shipsList.find((item) => item.id === cell.shipId);
  const segment = ship.coordinates.find((coord) => coord.row === row && coord.col === col);
  segment.hit = true;

  if (ship.coordinates.every((coord) => coord.hit)) {
    ship.sunk = true;
    return { valid: true, message: `Hit and sunk ${ship.name}!` };
  }

  return { valid: true, message: "Hit!" };
}

function checkWin(shipsList) {
  return shipsList.length > 0 && shipsList.every((ship) => ship.sunk);
}

function generateAllTargets() {
  const targets = [];

  for (let row = 0; row < GRID_SIZE; row += 1) {
    for (let col = 0; col < GRID_SIZE; col += 1) {
      targets.push({ row, col });
    }
  }

  return targets;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

setup();
