/**
 * connection.js - Módulo de Cliente para Comunicación por WebSockets (Socket.io)
 */

export class GameConnection {
  constructor(game) {
    this.game = game;
    this.socket = null;
    this.roomCode = null;
    this.myTeam = null; // 'red' o 'blue'
    this.isOnline = false;
  }

  // Intenta conectarse al servidor WebSocket
  init() {
    if (typeof io === 'undefined') {
      console.warn("Socket.io no está cargado. El modo online estará desactivado.");
      this.isOnline = false;
      return false;
    }
    
    // Conectarse al host actual
    this.socket = io();
    this.isOnline = true;
    this.setupListeners();
    return true;
  }

  setupListeners() {
    // Evento al unirse con éxito a una sala
    this.socket.on('room_joined', (data) => {
      this.roomCode = data.roomCode;
      this.myTeam = data.team;
      
      this.game.updateOnlineLobbyStatus(`Esperando oponente en Sala: ${this.roomCode}...`, true);
      document.getElementById('room-code-display').textContent = this.roomCode;
    });

    // Evento de inicio de partida cuando se llena la sala
    this.socket.on('game_start', (data) => {
      this.game.startOnlineGame(this.myTeam);
    });

    // Sincronizar lanzamiento de moneda
    this.socket.on('sync_coin_toss', (data) => {
      this.game.handleSyncedCoinToss(data.firstTeam);
    });

    // Sincronizar tirada de dados
    this.socket.on('sync_dice_roll', (data) => {
      this.game.handleSyncedDiceRoll(data.value);
    });

    // Sincronizar movimiento de unidad en el tablero
    this.socket.on('sync_move', (data) => {
      this.game.handleSyncedMove(data.unitId, data.newPos);
    });

    // Sincronizar fase de asedio
    this.socket.on('sync_siege_start', (data) => {
      this.game.handleSyncedSiegeStart(data.unitId, data.defenderTeam);
    });

    // Sincronizar selección de cartas en el asedio
    this.socket.on('sync_card_choice', (data) => {
      this.game.siege.setOnlineCardChoice(data.card, data.isAttacker);
    });

    // Sincronizar reclutamiento de unidades
    this.socket.on('sync_recruit', (data) => {
      this.game.handleSyncedRecruit(data.unitType, data.team, data.pos, data.unitId);
    });

    // Sincronizar mejoras de unidades
    this.socket.on('sync_upgrade', (data) => {
      this.game.handleSyncedUpgrade(data.unitId, data.upgradeType);
    });

    // Oponente desconectado
    this.socket.on('opponent_left', () => {
      this.game.handleOpponentDisconnect();
    });

    // Errores
    this.socket.on('err', (msg) => {
      alert(msg);
      this.game.resetToMenu();
    });
  }

  // --- MÉTODOS EMISORES DE EVENTOS ---

  createRoom(playerName) {
    if (!this.isOnline) return;
    this.socket.emit('create_room', { playerName });
  }

  joinRoom(playerName, roomCode) {
    if (!this.isOnline) return;
    this.socket.emit('join_room', { playerName, roomCode: roomCode.toUpperCase() });
  }

  leaveRoom() {
    if (!this.isOnline || !this.roomCode) return;
    this.socket.emit('leave_room', { roomCode: this.roomCode });
    this.roomCode = null;
    this.myTeam = null;
  }

  sendCoinToss(firstTeam) {
    if (!this.isOnline) return;
    this.socket.emit('coin_toss', { roomCode: this.roomCode, firstTeam });
  }

  sendDiceRoll(value) {
    if (!this.isOnline) return;
    this.socket.emit('dice_roll', { roomCode: this.roomCode, value });
  }

  sendMove(unitId, newPos) {
    if (!this.isOnline) return;
    this.socket.emit('move_unit', { roomCode: this.roomCode, unitId, newPos });
  }

  sendSiegeStart(unitId, defenderTeam) {
    if (!this.isOnline) return;
    this.socket.emit('siege_start', { roomCode: this.roomCode, unitId, defenderTeam });
  }

  sendCardChoice(card, isAttacker) {
    if (!this.isOnline) return;
    this.socket.emit('card_choice', { roomCode: this.roomCode, card, isAttacker });
  }

  sendRecruit(unitType, team, pos, unitId) {
    if (!this.isOnline) return;
    this.socket.emit('recruit_unit', { roomCode: this.roomCode, unitType, team, pos, unitId });
  }

  sendUpgrade(unitId, upgradeType) {
    if (!this.isOnline) return;
    this.socket.emit('upgrade_unit', { roomCode: this.roomCode, unitId, upgradeType });
  }
}
export default GameConnection;
