import { createServer } from "http";
import { Server } from "socket.io";
import express from "express";
import { nanoid } from "nanoid";

const app = express();
const server = createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

let games = {}; // roomId -> { players, board, currentPlayer }

function createBoard() {
  return Array.from({ length: 6 }, () => Array(7).fill(null));
}

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);

  // Step 2.1 Create new game
  socket.on("createGame", (name, callback) => {
    const roomId = nanoid(6);
    games[roomId] = {
      players: [{ id: socket.id, name, symbol: "🔴" }],
      board: createBoard(),
      currentPlayer: "🔴",
    };
    socket.join(roomId);
    callback(roomId);
  });

  // Step 2.2 Join game
  socket.on("joinGame", ({ roomId, name }, callback) => {
    const game = games[roomId];
    if (!game || game.players.length >= 2) {
      return callback({ error: "Game not available" });
    }
    game.players.push({ id: socket.id, name, symbol: "🟡" });
    socket.join(roomId);
    io.to(roomId).emit("gameUpdate", game);
    callback({ success: true, game });
  });

  // Step 2.3 Drop disc
  socket.on("dropDisc", ({ roomId, col }) => {
    const game = games[roomId];
    if (!game) return;

    const board = game.board;
    for (let row = 5; row >= 0; row--) {
      if (!board[row][col]) {
        board[row][col] = game.currentPlayer;
        game.currentPlayer = game.currentPlayer === "🔴" ? "🟡" : "🔴";
        break;
      }
    }
    io.to(roomId).emit("gameUpdate", game);
  });

  // Step 2.4 Cleanup when player leaves
  socket.on("disconnect", () => {
    for (let [roomId, game] of Object.entries(games)) {
      game.players = game.players.filter((p) => p.id !== socket.id);
      if (game.players.length === 0) delete games[roomId];
    }
  });
});

server.listen(4000, () => {
  console.log("✅ Server running on http://localhost:4000");
});
