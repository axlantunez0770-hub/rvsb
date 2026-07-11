/**
 * main.js - Core y Máquina de Estados de Rojo vs Azul (RvsB)
 */

import { Board } from './board.js';
import { SiegeGame } from './siege.js';
import { Player, Unit, UNIT_TEMPLATES } from './entities.js';
import { audio } from './audio.js';
import { GameConnection } from './connection.js';

class GameController {
  constructor() {
    this.gameState = 'MENU'; // 'MENU', 'BOARD_GAME', 'SIEGE_GAME', 'GAME_OVER'
    this.gameMode = null; // 'local', 'vs_ai', 'online'
    
    this.players = {
      red: new Player('red'),
      blue: new Player('blue')
    };
    
    this.units = []; // Listado de unidades en el tablero
    this.activePlayer = null; // 'red' o 'blue'
    
    // Control de fases de turno
    this.hasRolled = false;
    this.hasMoved = false;
    this.diceValue = 0;
    this.unitIdCounter = 1;
    this.isOnlineMoving = false; // Bloqueo de UI en modo online mientras el rival mueve
    
    // Módulos
    this.board = new Board('game-canvas', this);
    this.siege = new SiegeGame(this);
    this.connection = new GameConnection(this);
    
    this.initDomEvents();
  }

  // Enlazar eventos de clicks del DOM
  initDomEvents() {
    // Modo Local
    document.getElementById('btn-local').addEventListener('click', () => this.startLocalGame());
    
    // Mostrar selector de dificultad e iniciar Modo IA
    document.getElementById('btn-ai').addEventListener('click', () => {
      document.getElementById('ai-difficulty-selector').classList.remove('hidden');
      document.getElementById('online-lobby').classList.add('hidden');
      this.startGameVsAi();
    });
    
    // Mostrar Lobby Online
    document.getElementById('btn-online').addEventListener('click', () => {
      document.getElementById('online-lobby').classList.remove('hidden');
      document.getElementById('ai-difficulty-selector').classList.add('hidden');
      this.connection.init();
    });
    
    // Volver desde Lobby Online
    document.getElementById('btn-back-to-modes').addEventListener('click', () => {
      document.getElementById('online-lobby').classList.add('hidden');
    });

    // Crear Sala Online
    document.getElementById('btn-create-room').addEventListener('click', () => {
      const name = document.getElementById('player-name').value.trim() || 'Jugador';
      this.connection.createRoom(name);
    });

    // Unirse a Sala Online
    document.getElementById('btn-join-room').addEventListener('click', () => {
      const name = document.getElementById('player-name').value.trim() || 'Jugador';
      const code = document.getElementById('room-code-input').value.trim();
      if (!code) return alert("Ingresa un código de sala.");
      this.connection.joinRoom(name, code);
    });

    // Salir de sala de espera
    document.getElementById('btn-leave-room').addEventListener('click', () => {
      this.connection.leaveRoom();
      this.updateOnlineLobbyStatus('', false);
    });
    
    // Controles de juego en HUD
    document.getElementById('btn-toss-coin').addEventListener('click', () => this.tossCoin());
    document.getElementById('btn-roll-die').addEventListener('click', () => this.rollDie());
    document.getElementById('btn-forfeit').addEventListener('click', () => this.forfeit());
    
    // Botones de mejoras de habilidades moradas
    document.getElementById('btn-upgrade-atk').addEventListener('click', () => this.buyUpgrade('atk'));
    document.getElementById('btn-upgrade-def').addEventListener('click', () => this.buyUpgrade('def'));
    
    // Botón de Reinicio (Game Over)
    document.getElementById('btn-restart').addEventListener('click', () => this.resetToMenu());
    
    // Controles de Sonido (Mute)
    const toggleMute = () => {
      const isMuted = audio.toggleMute();
      const txt = isMuted ? '🔇 Sonido: OFF' : '🔊 Sonido: ON';
      document.getElementById('btn-toggle-sound-menu').textContent = txt;
      document.getElementById('btn-toggle-sound-game').textContent = isMuted ? '🔇' : '🔊';
    };
    document.getElementById('btn-toggle-sound-menu').addEventListener('click', toggleMute);
    document.getElementById('btn-toggle-sound-game').addEventListener('click', toggleMute);
  }

  // --- TRANSICIONES DE MODO DE JUEGO ---

  startLocalGame() {
    this.gameMode = 'local';
    this.setupNewGame();
  }

  startGameVsAi() {
    this.gameMode = 'vs_ai';
    this.setupNewGame();
  }

  // Inicializa el estado para Online
  startOnlineGame(team) {
    this.gameMode = 'online';
    this.setupNewGame();
    
    // Mostrar hud de equipos correspondientes
    this.addSystemLog(`Conectado como el equipo ${team === 'red' ? 'Rojo' : 'Azul'}.`);
    
    // Desactivar botones si no es nuestro turno
    if (this.connection.myTeam !== this.activePlayer) {
      this.disableActionButtons();
    }
  }

  // Reinicia y configura los parámetros de una nueva partida en el tablero
  setupNewGame() {
    this.gameState = 'BOARD_GAME';
    
    // Limpieza
    this.players.red = new Player('red');
    this.players.blue = new Player('blue');
    this.units = [];
    this.unitIdCounter = 1;
    
    // Oro inicial para poder comprar las primeras tropas
    this.players.red.gold = 3;
    this.players.blue.gold = 3;
    
    this.activePlayer = null;
    this.hasRolled = false;
    this.hasMoved = false;
    this.isOnlineMoving = false;
    
    // Ocultar menús y mostrar Tablero
    document.getElementById('main-menu').classList.add('hidden');
    document.getElementById('board-screen').classList.remove('hidden');
    document.getElementById('game-over-overlay').classList.add('hidden');
    
    // Limpiar dados y monedas
    document.getElementById('turn-indicator').textContent = 'Lanza la moneda para decidir el primer turno';
    document.getElementById('coin-visual').style.transform = 'none';
    document.getElementById('die-value').textContent = '-';
    
    document.getElementById('btn-toss-coin').classList.remove('hidden');
    document.getElementById('btn-roll-die').classList.add('hidden');
    
    this.updateHud();
    this.populateRecruitShop();
    this.board.selectedUnit = null;
    this.board.validMoves = [];
    this.board.draw();
    
    audio.startBGM();
  }

  // --- LÓGICA DE INICIATIVA: LANZAMIENTO DE MONEDA ---
  
  tossCoin() {
    // Si es online, solo el jugador Rojo (host/iniciador) decide la moneda, o la pide el servidor
    if (this.gameMode === 'online') {
      if (this.connection.myTeam !== 'red') return; // Solo el jugador rojo inicia
    }
    
    audio.playCoinSFX();
    
    // Decidir al azar quién empieza
    const firstTeam = Math.random() < 0.5 ? 'red' : 'blue';
    
    if (this.gameMode === 'online') {
      this.connection.sendCoinToss(firstTeam);
    } else {
      this.handleSyncedCoinToss(firstTeam);
    }
  }

  handleSyncedCoinToss(firstTeam) {
    const coin = document.getElementById('coin-visual');
    const rot = firstTeam === 'red' ? 1440 : 1620; // Giros de animación 3D
    coin.style.transform = `rotateY(${rot}deg)`;
    
    document.getElementById('btn-toss-coin').classList.add('hidden');
    
    setTimeout(() => {
      this.activePlayer = firstTeam;
      this.startTurn();
    }, 1500);
  }

  // --- BUCLE DE TURNOS ---

  startTurn() {
    this.hasRolled = false;
    this.hasMoved = false;
    
    document.getElementById('turn-indicator').textContent = `Turno: Reino ${this.activePlayer === 'red' ? 'Rojo 🔴' : 'Azul 🔵'}`;
    
    // Lógica de compensación / Ingreso Pasivo por el Generador Central (casilla 44)
    this.checkPassiveGoldGenerator();
    
    this.updateHud();
    this.updateUpgradeButtons();
    
    // Controlar acciones del jugador activo
    if (this.gameMode === 'online') {
      if (this.activePlayer === this.connection.myTeam) {
        document.getElementById('btn-roll-die').classList.remove('hidden');
        this.isOnlineMoving = false;
      } else {
        document.getElementById('btn-roll-die').classList.add('hidden');
        this.isOnlineMoving = true; // Bloquear clicks en el canvas para el oponente
      }
    } else if (this.gameMode === 'vs_ai' && this.activePlayer === 'blue') {
      // Turno de la IA
      document.getElementById('btn-roll-die').classList.add('hidden');
      setTimeout(() => {
        this.playAiTurn();
      }, 1000);
    } else {
      // Local o turno del Humano en VS IA
      document.getElementById('btn-roll-die').classList.remove('hidden');
    }
    
    this.board.draw();
  }

  // Chequea si el jugador activo tiene una unidad sobre la casilla 44 al iniciar su turno
  checkPassiveGoldGenerator() {
    const unitOnGen = this.getUnitAt(44);
    if (unitOnGen && unitOnGen.owner === this.activePlayer) {
      this.players[this.activePlayer].gold += 3;
      audio.playGoldIncomeSFX();
      this.addSystemLog(`Generador Central: ¡Reino ${this.activePlayer === 'red' ? 'Rojo' : 'Azul'} recibe +3🪙 pasivos!`);
    }
  }

  // --- TIRADA DE DADO (1d6) ---

  rollDie() {
    if (this.hasRolled) return;
    
    audio.playDiceSFX();
    const roll = Math.floor(Math.random() * 6) + 1;
    
    if (this.gameMode === 'online') {
      this.connection.sendDiceRoll(roll);
    } else {
      this.handleSyncedDiceRoll(roll);
    }
  }

  handleSyncedDiceRoll(roll) {
    this.diceValue = roll;
    this.hasRolled = true;
    
    document.getElementById('die-value').textContent = roll;
    document.getElementById('btn-roll-die').classList.add('hidden');
    
    this.addSystemLog(`El Reino ${this.activePlayer === 'red' ? 'Rojo' : 'Azul'} tiró un ${roll}.`);
    
    // Si no tiene unidades en el tablero, y no tiene suficiente oro para comprar unidades, su turno termina
    const myUnits = this.units.filter(u => u.owner === this.activePlayer);
    const minCostUnit = Math.min(...Object.values(UNIT_TEMPLATES).map(t => t.cost));
    const gold = this.players[this.activePlayer].gold;
    
    // Comprobar si hay movimientos válidos posibles
    let hasPossibleMove = false;
    myUnits.forEach(u => {
      this.board.calculateValidMoves(u, roll);
      if (this.board.validMoves.length > 0) {
        hasPossibleMove = true;
      }
    });
    
    this.board.validMoves = []; // Resetear cálculo temporal
    
    if (myUnits.length === 0 && gold < minCostUnit) {
      this.addSystemLog("Sin oro ni unidades. Turno perdido.");
      setTimeout(() => this.endTurn(), 1500);
      return;
    }
    
    if (myUnits.length > 0 && !hasPossibleMove && gold < minCostUnit) {
      this.addSystemLog("Sin movimientos válidos posibles. Turno perdido.");
      setTimeout(() => this.endTurn(), 1500);
    }
  }

  // --- MOVIMIENTO DE UNIDADES Y ENTRADA A ASEDIÓ ---

  moveUnit(unit, newPos) {
    if (this.gameMode === 'online') {
      this.connection.sendMove(unit.id, newPos);
    } else {
      this.handleSyncedMove(unit.id, newPos);
    }
  }

  handleSyncedMove(unitId, newPos) {
    const unit = this.units.find(u => u.id === unitId);
    if (!unit) return;
    
    audio.playWalkSFX();
    unit.position = newPos;
    this.hasMoved = true;
    
    this.addSystemLog(`Se movió a la casilla ${newPos}.`);
    
    // Comprobar si se inicia un combate de Asedio (si está adyacente a la estatua enemiga)
    let isAdjacentToEnemyStatue = false;
    let enemyTeam = unit.owner === 'red' ? 'blue' : 'red';
    
    if (unit.owner === 'red' && (newPos === 83 || newPos === 85)) {
      isAdjacentToEnemyStatue = true;
    } else if (unit.owner === 'blue' && (newPos === 3 || newPos === 5)) {
      isAdjacentToEnemyStatue = true;
    }
    
    if (isAdjacentToEnemyStatue) {
      // Iniciar Asedio
      setTimeout(() => {
        this.gameState = 'SIEGE_GAME';
        if (this.gameMode === 'online') {
          // Enviar señal de inicio de asedio online
          this.connection.sendSiegeStart(unit.id, enemyTeam);
        } else {
          this.handleSyncedSiegeStart(unit.id, enemyTeam);
        }
      }, 1000);
    } else {
      // Turno normal finalizado
      setTimeout(() => this.endTurn(), 1000);
    }
  }

  handleSyncedSiegeStart(unitId, defenderTeam) {
    const unit = this.units.find(u => u.id === unitId);
    if (!unit) return;
    
    this.gameState = 'SIEGE_GAME';
    this.siege.startSiege(unit, defenderTeam);
  }

  // Vuelve al tablero principal tras finalizar el asedio
  endSiegePhase() {
    this.gameState = 'BOARD_GAME';
    
    // Comprobar si alguna estatua fue destruida (HP <= 0)
    if (this.players.red.statueHp <= 0) {
      this.triggerGameOver('blue');
    } else if (this.players.blue.statueHp <= 0) {
      this.triggerGameOver('red');
    } else {
      this.endTurn();
    }
  }

  // --- FINALIZACIÓN DE TURNO ---

  endTurn() {
    // Alternar jugador activo
    this.activePlayer = this.activePlayer === 'red' ? 'blue' : 'red';
    this.startTurn();
  }

  // --- COMPRA / RECLUTAMIENTO DE UNIDADES ---

  populateRecruitShop() {
    const shopContainer = document.getElementById('recruit-shop');
    shopContainer.innerHTML = '';
    
    Object.values(UNIT_TEMPLATES).forEach(template => {
      if (template.id === 'spirit') return; // Espíritu no se compra
      
      const btn = document.createElement('button');
      btn.className = 'shop-item';
      btn.id = `btn-recruit-${template.id}`;
      btn.innerHTML = `
        <span class="icon">${template.icon}</span>
        <span class="name">${template.name}</span>
        <span class="cost">${template.cost} 🪙</span>
      `;
      
      btn.addEventListener('click', () => this.buyUnit(template.id));
      shopContainer.appendChild(btn);
    });
  }

  buyUnit(unitType) {
    if (this.gameState !== 'BOARD_GAME' || this.isOnlineMoving) return;
    
    const template = UNIT_TEMPLATES[unitType];
    const player = this.players[this.activePlayer];
    
    if (player.gold < template.cost) {
      alert("No tienes suficiente oro.");
      return;
    }
    
    // Determinar casilla inicial en su base (1 para Rojo, 87 para Azul)
    const spawnPos = this.activePlayer === 'red' ? 1 : 87;
    
    // Verificar si la casilla inicial está libre
    if (this.getUnitAt(spawnPos)) {
      alert("La casilla de inicio está ocupada por otra unidad.");
      return;
    }
    
    // Descontar oro
    player.gold -= template.cost;
    
    const newId = `unit_${this.activePlayer}_${this.unitIdCounter++}`;
    
    if (this.gameMode === 'online') {
      this.connection.sendRecruit(unitType, this.activePlayer, spawnPos, newId);
    } else {
      this.handleSyncedRecruit(unitType, this.activePlayer, spawnPos, newId);
    }
  }

  handleSyncedRecruit(unitType, team, pos, unitId) {
    const newUnit = new Unit(unitType, team, pos, unitId);
    this.units.push(newUnit);
    
    audio.playGoldIncomeSFX();
    this.addSystemLog(`Reino ${team === 'red' ? 'Rojo' : 'Azul'} reclutó un ${newUnit.name}.`);
    
    this.updateHud();
    this.board.draw();
  }

  // --- SISTEMA DE MEJORAS (HABILIDADES MORADAS) ---

  updateUpgradeButtons() {
    const selected = this.board.selectedUnit;
    const player = this.players[this.activePlayer];
    
    const atkBtn = document.getElementById('btn-upgrade-atk');
    const defBtn = document.getElementById('btn-upgrade-def');
    
    // Solo habilitar si hay una unidad seleccionada propia en el tablero
    // Y si el jugador activo tiene al menos 5 de oro y la unidad tiene < 2 mejoras
    const canUpgrade = selected && selected.owner === this.activePlayer && player.gold >= 5 && selected.upgrades.length < 2;
    
    // También deshabilitar en el turno online del oponente
    const isMyTurnOnline = this.gameMode !== 'online' || (this.connection.myTeam === this.activePlayer);
    
    atkBtn.disabled = !(canUpgrade && isMyTurnOnline);
    defBtn.disabled = !(canUpgrade && isMyTurnOnline);
  }

  buyUpgrade(type) {
    const selected = this.board.selectedUnit;
    if (!selected) return;
    
    const player = this.players[this.activePlayer];
    player.gold -= 5;
    
    if (this.gameMode === 'online') {
      this.connection.sendUpgrade(selected.id, type);
    } else {
      this.handleSyncedUpgrade(selected.id, type);
    }
  }

  handleSyncedUpgrade(unitId, upgradeType) {
    const unit = this.units.find(u => u.id === unitId);
    if (!unit) return;
    
    unit.addUpgrade(upgradeType);
    this.addSystemLog(`El ${unit.name} mejoró su ${upgradeType === 'atk' ? 'Fuerza ⚔️' : 'Protección 🛡️'}.`);
    
    audio.playGoldIncomeSFX();
    this.updateHud();
    this.updateUpgradeButtons();
    this.board.draw();
  }

  // --- CONTROL DE IA (MOVIMIENTO DE DIFICULTAD BÁSICA EN TABLERO) ---
  
  playAiTurn() {
    // 1. Tirar dado de forma simulada
    audio.playDiceSFX();
    const roll = Math.floor(Math.random() * 6) + 1;
    this.diceValue = roll;
    this.hasRolled = true;
    document.getElementById('die-value').textContent = roll;
    this.addSystemLog(`[IA] Tiró un ${roll}.`);
    
    // 2. Buscar tropas que puedan moverse
    const aiUnits = this.units.filter(u => u.owner === 'blue');
    
    // Comprar tropa si no hay en el tablero y tiene oro
    if (aiUnits.length === 0 && this.players.blue.gold >= 1) {
      // IA compra una tropa al azar disponible
      const templates = Object.values(UNIT_TEMPLATES).filter(t => t.id !== 'spirit' && t.cost <= this.players.blue.gold);
      if (templates.length > 0) {
        const chosen = templates[Math.floor(Math.random() * templates.length)];
        // Simular compra
        const spawnPos = 87;
        if (!this.getUnitAt(spawnPos)) {
          this.players.blue.gold -= chosen.cost;
          const newId = `unit_blue_${this.unitIdCounter++}`;
          this.handleSyncedRecruit(chosen.id, 'blue', spawnPos, newId);
          setTimeout(() => this.endTurn(), 1200);
          return;
        }
      }
    }
    
    // Evaluar movimientos de las unidades existentes
    let bestMove = null; // { unit, dest }
    
    for (const unit of aiUnits) {
      this.board.calculateValidMoves(unit, roll);
      if (this.board.validMoves.length > 0) {
        // Encontrar movimiento que la acerque más a la estatua roja (posición 4)
        for (const dest of this.board.validMoves) {
          const dist = Math.abs(dest - 4);
          if (!bestMove || dist < bestMove.dist) {
            bestMove = { unit, dest, dist };
          }
        }
      }
    }
    
    // Si hay un movimiento óptimo, realizarlo
    if (bestMove) {
      setTimeout(() => {
        this.moveUnit(bestMove.unit, bestMove.dest);
      }, 1000);
    } else {
      // Si no puede mover pero tiene oro para comprar y la casilla está libre, compra
      if (this.players.blue.gold >= 1 && !this.getUnitAt(87)) {
        const templates = Object.values(UNIT_TEMPLATES).filter(t => t.id !== 'spirit' && t.cost <= this.players.blue.gold);
        const chosen = templates[Math.floor(Math.random() * templates.length)];
        this.players.blue.gold -= chosen.cost;
        const newId = `unit_blue_${this.unitIdCounter++}`;
        this.handleSyncedRecruit(chosen.id, 'blue', 87, newId);
      } else {
        this.addSystemLog("[IA] No puede realizar acciones.");
      }
      setTimeout(() => this.endTurn(), 1200);
    }
  }

  // --- HABILIDAD ESPECIAL: INVOCAR ESPÍRITU DE FUEGO (MAGO) ---

  spawnSummonedUnit(owner, magePos) {
    // Buscar casilla adyacente libre (por ejemplo, adelante o atrás del mago)
    const possiblePositions = [magePos - 1, magePos + 1];
    let freePos = null;
    
    for (const pos of possiblePositions) {
      if (pos >= 1 && pos <= 87 && pos !== 4 && pos !== 84 && !this.getUnitAt(pos)) {
        freePos = pos;
        break;
      }
    }
    
    if (freePos !== null) {
      const newId = `spirit_${owner}_${this.unitIdCounter++}`;
      const spirit = new Unit('spirit', owner, freePos, newId);
      this.units.push(spirit);
      this.addSystemLog(`✨ ¡Se ha invocado un Espíritu de Fuego en la casilla ${freePos}!`);
    }
  }

  // Habilidad Nigromante: Resucita la primera unidad aliada caída
  reviveUnit(team) {
    // Simula una resurrección en la base si está libre
    const spawnPos = team === 'red' ? 1 : 87;
    if (!this.getUnitAt(spawnPos)) {
      const newId = `revived_${team}_${this.unitIdCounter++}`;
      // Resucita un guerrero por defecto
      const resurrected = new Unit('warrior', team, spawnPos, newId);
      this.units.push(resurrected);
      this.addSystemLog(`💀 ¡El Nigromante resucitó un Guerrero en la base!`);
      this.board.draw();
    }
  }

  // --- ELEMENTOS AUXILIARES ---

  getUnitAt(position) {
    return this.units.find(u => u.position === position);
  }

  removeUnit(unit) {
    this.units = this.units.filter(u => u.id !== unit.id);
    if (this.board.selectedUnit?.id === unit.id) {
      this.board.selectedUnit = null;
    }
    this.board.draw();
  }

  // Actualiza los medidores de vida e indicadores de oro en la pantalla
  updateHud() {
    // Oro
    document.getElementById('red-gold').textContent = `${this.players.red.gold} 🪙`;
    document.getElementById('blue-gold').textContent = `${this.players.blue.gold} 🪙`;
    
    // Corazones
    document.getElementById('red-statue-hp').textContent = '❤️'.repeat(Math.max(0, this.players.red.statueHp));
    document.getElementById('blue-statue-hp').textContent = '❤️'.repeat(Math.max(0, this.players.blue.statueHp));
    
    // Habilitar/Deshabilitar botones de reclutamiento según el oro del jugador activo
    const gold = this.players[this.activePlayer]?.gold || 0;
    Object.values(UNIT_TEMPLATES).forEach(template => {
      if (template.id === 'spirit') return;
      const btn = document.getElementById(`btn-recruit-${template.id}`);
      if (btn) {
        const isMyTurnOnline = this.gameMode !== 'online' || (this.connection.myTeam === this.activePlayer);
        if (gold >= template.cost && this.gameState === 'BOARD_GAME' && isMyTurnOnline) {
          btn.classList.remove('disabled');
        } else {
          btn.classList.add('disabled');
        }
      }
    });
  }

  disableActionButtons() {
    document.getElementById('btn-roll-die').classList.add('hidden');
    this.updateUpgradeButtons();
  }

  addSystemLog(text) {
    // Escribir en la consola del juego o usar log visible si implementas uno.
    console.log(`[RvsB] ${text}`);
  }

  updateOnlineLobbyStatus(msg, isWaiting) {
    const waitingSection = document.getElementById('online-waiting');
    const lobbySection = document.getElementById('online-lobby');
    
    if (isWaiting) {
      waitingSection.classList.remove('hidden');
      lobbySection.classList.add('hidden');
      document.getElementById('waiting-status').textContent = msg;
    } else {
      waitingSection.classList.add('hidden');
      lobbySection.classList.remove('hidden');
    }
  }

  // Rinde la partida activa
  forfeit() {
    if (confirm("¿Estás seguro de que quieres rendirte?")) {
      const loser = this.gameMode === 'online' ? this.connection.myTeam : this.activePlayer;
      const winner = loser === 'red' ? 'blue' : 'red';
      this.triggerGameOver(winner);
    }
  }

  handleOpponentDisconnect() {
    alert("Tu oponente se ha desconectado.");
    this.resetToMenu();
  }

  // --- GAME OVER ---

  triggerGameOver(winningTeam) {
    this.gameState = 'GAME_OVER';
    audio.stopBGM();
    
    document.getElementById('game-over-title').textContent = `¡VICTORIA PARA EL REINO ${winningTeam === 'red' ? 'ROJO' : 'AZUL'}!`;
    document.getElementById('game-over-msg').textContent = winningTeam === 'red' 
      ? 'El Reino Rojo ha destruido la Estatua Azul.' 
      : 'El Reino Azul ha destruido la Estatua Roja.';
      
    document.getElementById('game-over-overlay').classList.remove('hidden');
  }

  resetToMenu() {
    this.gameState = 'MENU';
    
    // Desconectarse si está online
    if (this.gameMode === 'online') {
      this.connection.leaveRoom();
    }
    
    document.getElementById('board-screen').classList.add('hidden');
    document.getElementById('game-over-overlay').classList.add('hidden');
    document.getElementById('main-menu').classList.remove('hidden');
    document.getElementById('online-waiting').classList.add('hidden');
    document.getElementById('online-lobby').classList.add('hidden');
    document.getElementById('ai-difficulty-selector').classList.add('hidden');
    
    audio.stopBGM();
  }
}

// Iniciar aplicación al cargar
window.addEventListener('DOMContentLoaded', () => {
  window.game = new GameController();
});
export default GameController;
