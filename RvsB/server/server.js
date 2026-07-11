/**
 * server.js - Servidor Backend Node.js con Express y Socket.io
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

// Servir archivos estáticos del cliente
app.use(express.static(path.join(__dirname, '../client')));

// Memoria de salas activas
// Estructura: { [roomCode]: { players: [ { id, name, team } ], cards: { attacker: null, defender: null } } }
const rooms = {};

// Utilidad para generar códigos de sala aleatorios
function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

io.on('connection', (socket) => {
  console.log(`Usuario conectado: ${socket.id}`);

  // 1. Crear Sala
  socket.on('create_room', (data) => {
    let roomCode = generateRoomCode();
    while (rooms[roomCode]) {
      roomCode = generateRoomCode();
    }
    
    rooms[roomCode] = {
      players: [{ id: socket.id, name: data.playerName, team: 'red' }],
      cards: { attacker: null, defender: null }
    };
    
    socket.join(roomCode);
    socket.roomCode = roomCode;
    socket.team = 'red';
    
    socket.emit('room_joined', { roomCode, team: 'red' });
    console.log(`Sala creada: ${roomCode} por ${data.playerName}`);
  });

  // 2. Unirse a Sala existente
  socket.on('join_room', (data) => {
    const roomCode = data.roomCode;
    const room = rooms[roomCode];
    
    if (!room) {
      socket.emit('err', 'La sala no existe.');
      return;
    }
    
    if (room.players.length >= 2) {
      socket.emit('err', 'La sala está llena.');
      return;
    }
    
    room.players.push({ id: socket.id, name: data.playerName, team: 'blue' });
    
    socket.join(roomCode);
    socket.roomCode = roomCode;
    socket.team = 'blue';
    
    socket.emit('room_joined', { roomCode, team: 'blue' });
    
    // Notificar inicio de juego
    io.to(roomCode).emit('game_start', {
      players: room.players
    });
    
    console.log(`Jugador ${data.playerName} se unió a sala ${roomCode}`);
  });

  // 3. Salir de Sala
  socket.on('leave_room', (data) => {
    handleLeaveRoom(socket);
  });

  // 4. Lanzamiento de Moneda (Iniciativa)
  socket.on('coin_toss', (data) => {
    io.to(data.roomCode).emit('sync_coin_toss', { firstTeam: data.firstTeam });
  });

  // 5. Lanzamiento de Dado (1d6)
  socket.on('dice_roll', (data) => {
    io.to(data.roomCode).emit('sync_dice_roll', { value: data.value });
  });

  // 6. Movimiento en Tablero
  socket.on('move_unit', (data) => {
    socket.to(data.roomCode).emit('sync_move', { unitId: data.unitId, newPos: data.newPos });
  });

  // 7. Inicio de Asedio
  socket.on('siege_start', (data) => {
    io.to(data.roomCode).emit('sync_siege_start', { unitId: data.unitId, defenderTeam: data.defenderTeam });
  });

  // 8. Reclutamiento de Unidad
  socket.on('recruit_unit', (data) => {
    socket.to(data.roomCode).emit('sync_recruit', { 
      unitType: data.unitType, 
      team: data.team, 
      pos: data.pos, 
      unitId: data.unitId 
    });
  });

  // 9. Mejora de Unidad (Habilidades Moradas)
  socket.on('upgrade_unit', (data) => {
    socket.to(data.roomCode).emit('sync_upgrade', { unitId: data.unitId, upgradeType: data.upgradeType });
  });

  // 10. Selección simultánea de Cartas de Asedio
  socket.on('card_choice', (data) => {
    const room = rooms[data.roomCode];
    if (!room) return;
    
    if (data.isAttacker) {
      room.cards.attacker = data.card;
    } else {
      room.cards.defender = data.card;
    }
    
    // Revelar simultáneamente solo cuando ambos eligen
    if (room.cards.attacker && room.cards.defender) {
      io.to(data.roomCode).emit('sync_card_choice', { card: room.cards.attacker, isAttacker: true });
      io.to(data.roomCode).emit('sync_card_choice', { card: room.cards.defender, isAttacker: false });
      
      // Limpiar para la siguiente ronda
      room.cards.attacker = null;
      room.cards.defender = null;
    }
  });

  // Desconexión
  socket.on('disconnect', () => {
    console.log(`Usuario desconectado: ${socket.id}`);
    handleLeaveRoom(socket);
  });
});

function handleLeaveRoom(socket) {
  const roomCode = socket.roomCode;
  if (!roomCode || !rooms[roomCode]) return;
  
  const room = rooms[roomCode];
  room.players = room.players.filter(p => p.id !== socket.id);
  
  // Si no quedan jugadores, eliminar sala
  if (room.players.length === 0) {
    delete rooms[roomCode];
    console.log(`Sala eliminada por vacío: ${roomCode}`);
  } else {
    // Si queda un jugador, notificarle el abandono
    socket.to(roomCode).emit('opponent_left');
    console.log(`Jugador abandonó sala: ${roomCode}. Notificando al rival.`);
  }
  
  socket.leave(roomCode);
  socket.roomCode = null;
}

server.listen(PORT, () => {
  console.log(`Servidor de RvsB escuchando en el puerto ${PORT}`);
});
